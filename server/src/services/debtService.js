import Debt from "../models/Debt.js";
import Transaction from "../models/Transaction.js";
import { cardsOf, withCards } from "../utils/cards.js";
import { VND } from "../utils/currency.js";
import { httpError } from "../utils/httpError.js";
import { dayNoon, vietnamDay } from "../utils/month.js";
import { OPENING_KINDS, PAYMENT_KINDS, PAYMENT_KIND_OF } from "../utils/debtKinds.js";
import { OLDEST_FIRST, openBooks } from "./books.js";
import { categoryNotAllowed, findOwnedCategory, findSystemCategory, getCategory } from "./categoryService.js";
import { ensureDefaultWallet } from "./defaultWallet.js";
import { WALLET_FIELDS, findUsableWallet } from "./walletService.js";

// Debts ("Vay nợ"): money borrowed from someone (borrow, Đi vay) or lent to someone (lend, Cho vay).
// A debt is opened by one transaction of its kind (POST /debts) and paid back by payments (POST /transactions with a
// Trả nợ / Thu nợ category and the debtId). Its numbers come from those transactions:
//   principal = the opening amount, paid = the sum of the payments, remaining = principal - paid,
//   status = "settled" once nothing remains, "open" before.
// The transactions are type "debt": they move money in their wallets, and no income or expense total counts them.

const CATEGORY_FIELDS = "name color icon type debtKind system";

const isOpening = (transaction) => OPENING_KINDS.includes(transaction.debtKind);
// The id of the debt of a transaction, whether it is populated or not
const debtIdOf = (transaction) => transaction.debtId?._id ?? transaction.debtId;

const debtNotFound = () => httpError(404, "Debt not found", "DEBT_NOT_FOUND");
const dueTooEarly = () => httpError(400, "The due date cannot be before the day of the debt", "DUE_BEFORE_DATE");
const paymentTooEarly = () => httpError(400, "A payment cannot be dated before the day of its debt", "PAYMENT_BEFORE_DEBT");
const belowPaid = () => httpError(400, "The amount cannot be less than what was already paid", "DEBT_BELOW_PAID");
const paymentTooMuch = () => httpError(400, "The amount is more than what is left of this debt", "PAYMENT_TOO_MUCH");
const debtInVnd = () => httpError(400, "A debt is always in VND", "CURRENCY_INVALID");
export const noDebtHere = () => httpError(400, "Only a debt payment can name a debt");

// Filtering by userId as well means another user's debt looks like it does not exist (404)
async function findOwned(userId, id) {
  const debt = await Debt.findOne({ _id: id, userId });
  if (!debt) throw debtNotFound();
  return debt;
}

// A debt category of the user for this debt kind (404 for a category of another user, 400 for another kind)
async function findDebtCategory(userId, categoryId, debtKind) {
  const category = await getCategory(userId, categoryId);
  if (category.debtKind !== debtKind) throw categoryNotAllowed("This category cannot be used for this kind of debt");
  return category;
}

const transactionsOf = (userId, debtId) => Transaction.find({ userId, debtId }).sort(OLDEST_FIRST);

// The numbers of one debt, from its transactions
function amountsFrom(transactions) {
  const opening = transactions.find(isOpening) ?? null;
  const payments = transactions.filter((transaction) => !isOpening(transaction));
  const principal = opening?.amount ?? 0;
  const paid = payments.reduce((sum, transaction) => sum + transaction.amount, 0);
  return { opening, payments, principal, paid, remaining: principal - paid };
}

// `except`: the id of the payment that is being edited, so its old amount does not count
async function amountsOf(userId, debtId, except) {
  const transactions = await transactionsOf(userId, debtId);
  return amountsFrom(transactions.filter(({ _id }) => !_id.equals(except)));
}

// The category and the wallet of a debt, and of its transactions, as the API shows them
async function loadCards(books) {
  const [categories, wallets] = await Promise.all([books.categories(), books.wallets()]);
  return { category: cardsOf(categories, CATEGORY_FIELDS), wallet: cardsOf(wallets, WALLET_FIELDS) };
}

// The debt as the API returns it. date, wallet, note and category are those of its opening transaction.
function withAmounts(debt, transactions, cards) {
  const { opening, payments, principal, paid, remaining } = amountsFrom(transactions);
  const json = {
    ...debt.toJSON(),
    principal,
    paid,
    remaining,
    status: remaining > 0 ? "open" : "settled",
    date: opening?.date ?? debt.createdAt,
    wallet: opening?.walletId ?? null,
    category: opening?.categoryId ?? null,
    note: opening?.note ?? "",
    openingId: opening?._id ?? null,
    payments: payments.length,
    lastPaymentDate: payments.at(-1)?.date ?? null,
  };
  return withCards(json, cards);
}

// Open debts first: the nearest due date first (no due date after them), then the newest. Settled debts last, the most
// recently paid first.
function sortDebts(debts) {
  return debts.sort((a, b) => {
    if (a.status !== b.status) return a.status === "open" ? -1 : 1;
    if (a.status === "settled") return (b.lastPaymentDate ?? b.date) - (a.lastPaymentDate ?? a.date);
    if (a.dueDate && b.dueDate) return a.dueDate - b.dueDate || b.date - a.date;
    if (a.dueDate || b.dueDate) return a.dueDate ? -1 : 1;
    return b.date - a.date;
  });
}

// query: { status, kind }, both optional (checked by validateListDebts)
export async function listDebts(userId, { status, kind } = {}, books = openBooks(userId)) {
  const [debts, transactions, cards] = await Promise.all([books.debts(), books.debtTransactions(), loadCards(books)]);
  const byDebt = Map.groupBy(transactions, ({ debtId }) => String(debtId));
  const list = debts.map((debt) => withAmounts(debt, byDebt.get(String(debt._id)) ?? [], cards));
  return sortDebts(list.filter((debt) => (!kind || debt.kind === kind) && (!status || debt.status === status)));
}

// What is still to pay back on the debts the user borrowed (payable) and to collect on the ones the user lent (receivable)
export async function debtTotals(userId, books) {
  const open = await listDebts(userId, { status: "open" }, books);
  const sum = (kind) => open.filter((debt) => debt.kind === kind).reduce((total, debt) => total + debt.remaining, 0);
  return { payable: sum("borrow"), receivable: sum("lend") };
}

// The debt with its history: every transaction of it, newest first
export async function getDebt(userId, id) {
  const [debt, transactions, cards] = await Promise.all([
    findOwned(userId, id),
    transactionsOf(userId, id),
    loadCards(openBooks(userId)),
  ]);
  const history = transactions.map((transaction) => withCards(transaction.toJSON(), cards)).reverse();
  return { ...withAmounts(debt, transactions, cards), history };
}

// Opens a debt: the Debt and its first transaction (money in for borrow, out for lend). The category is the system one of
// the kind (Đi vay / Cho vay) unless the request names one of the user's own debt categories of that kind.
export async function createDebt(userId, data, language) {
  const { kind, person, amount, walletId, date = new Date(), dueDate, note = "", categoryId } = data;
  const category = categoryId
    ? await findDebtCategory(userId, categoryId, kind)
    : await findSystemCategory(userId, "debt", kind, language);
  const wallet = walletId ? await findUsableWallet(userId, walletId) : await ensureDefaultWallet(userId);
  if (dueDate && dueDate < vietnamDay(date)) throw dueTooEarly();

  const debt = await Debt.create({ userId, kind, person, dueDate: dueDate ? dayNoon(dueDate) : null });
  try {
    await Transaction.create({
      userId,
      categoryId: category._id,
      walletId: wallet._id,
      type: "debt",
      debtKind: kind,
      debtId: debt._id,
      amount,
      currency: VND,
      note,
      date,
    });
  } catch (err) {
    // No debt without its opening transaction
    await debt.deleteOne();
    throw err;
  }
  return getDebt(userId, debt._id);
}

// What must stay true between a debt, its opening and its payments when the opening changes, on the debt itself or on its
// transaction: the amount covers what was already paid, the debt is due on or after its day, and no payment is before that
// day. `amount` and `date` are the new values, undefined when they stay as they are.
function checkOpening(debt, { opening, paid, payments }, { amount, date }) {
  if (amount !== undefined && amount < paid) throw belowPaid();
  const day = vietnamDay(date ?? opening.date);
  if (debt.dueDate && vietnamDay(debt.dueDate) < day) throw dueTooEarly();
  if (payments.length > 0 && vietnamDay(payments[0].date) < day) throw paymentTooEarly(); // the oldest one comes first
}

// person and dueDate are the debt's own. amount, walletId, date, note and categoryId change its opening transaction.
// The amount cannot go below what was already paid back, so "remaining" never goes below 0.
export async function updateDebt(userId, id, changes) {
  const debt = await findOwned(userId, id);
  const amounts = await amountsOf(userId, debt._id);
  const { opening } = amounts;
  if (!opening) throw debtNotFound();

  const openingChanges = {};
  if (changes.amount !== undefined) openingChanges.amount = changes.amount;
  if (changes.walletId !== undefined && changes.walletId !== String(opening.walletId)) {
    openingChanges.walletId = (await findUsableWallet(userId, changes.walletId))._id;
  }
  if (changes.categoryId !== undefined) openingChanges.categoryId = (await findDebtCategory(userId, changes.categoryId, debt.kind))._id;
  if (changes.date !== undefined) openingChanges.date = changes.date;
  if (changes.note !== undefined) openingChanges.note = changes.note;

  if (changes.person !== undefined) debt.person = changes.person;
  if (changes.dueDate !== undefined) debt.dueDate = changes.dueDate ? dayNoon(changes.dueDate) : null;
  checkOpening(debt, amounts, openingChanges);

  if (Object.keys(openingChanges).length > 0) await saveDebtChanges(userId, opening, openingChanges);
  await debt.save();
  return getDebt(userId, debt._id);
}

// The debt and every transaction of it go, so the wallets are as if it never happened (a debt entered by mistake)
export async function deleteDebt(userId, id) {
  const debt = await findOwned(userId, id);
  const { deletedCount } = await Transaction.deleteMany({ userId, debtId: debt._id });
  await debt.deleteOne();
  return { _id: debt._id, deletedTransactions: deletedCount };
}

// ----- the transactions of a debt, for transactionService -----

// A payment of this kind (repay or collect) for this debt, of this amount and date: the debt must be the user's, of the
// kind the payment pays back (Trả nợ pays a debt the user borrowed, Thu nợ one the user lent), the amount cannot be more
// than what remains, and the date cannot be before the day of the debt. `except`: the payment being edited, whose old
// amount is not counted.
async function checkPayment(userId, { debtId, paymentKind, amount, date, except }) {
  const debt = await findOwned(userId, debtId);
  if (PAYMENT_KIND_OF[debt.kind] !== paymentKind) {
    throw httpError(400, "This category cannot pay back this debt", "DEBT_KIND_MISMATCH");
  }
  const { opening, remaining } = await amountsOf(userId, debt._id, except);
  if (amount > remaining) throw paymentTooMuch();
  if (opening && vietnamDay(date) < vietnamDay(opening.date)) throw paymentTooEarly();
}

// What a new transaction with a debt category gets on top of the usual fields, once it is checked. Trả nợ / Thu nợ (repay,
// collect) need the debt they pay back; Đi vay / Cho vay open one, which is done with POST /debts (a debt needs a person).
export async function newPaymentFields(userId, { debtKind }, { debtId, amount, currency = VND, date = new Date() }) {
  if (!PAYMENT_KINDS.includes(debtKind)) throw categoryNotAllowed("A new loan or debt is created in Debts");
  if (!debtId) throw httpError(400, "Choose the debt this payment is for", "DEBT_REQUIRED");
  if (currency !== VND) throw debtInVnd();
  await checkPayment(userId, { debtId, paymentKind: debtKind, amount, date });
  return { debtKind, debtId, currency };
}

// The checks of an edit of a debt transaction. It stays a transaction of its debt kind (a Trả nợ can move to another
// Trả nợ category, never to an expense). The opening of a debt keeps to its payments and its due date (checkOpening); a
// payment cannot pay more than what is left (without its own old amount) or be before the day of its debt.
export async function checkDebtChanges(userId, transaction, changes) {
  if (changes.currency !== undefined && changes.currency !== VND) throw debtInVnd();
  if (changes.categoryId !== undefined) {
    const category = await findOwnedCategory(userId, changes.categoryId);
    if (category.debtKind !== transaction.debtKind) throw categoryNotAllowed("This category cannot be used for this transaction");
  }

  if (isOpening(transaction)) {
    if (changes.debtId !== undefined) throw noDebtHere();
    const debt = await findOwned(userId, debtIdOf(transaction));
    checkOpening(debt, await amountsOf(userId, debt._id), changes);
  } else if (changes.amount !== undefined || changes.date !== undefined || changes.debtId !== undefined) {
    const { amount, date, debtId } = { amount: transaction.amount, date: transaction.date, debtId: debtIdOf(transaction), ...changes };
    await checkPayment(userId, { debtId, paymentKind: transaction.debtKind, amount, date, except: transaction._id });
  }
}

// Two requests at the same moment can both pass the checks above, so what is left of the debt is looked at again once a
// payment is saved. Below 0, or when the debt was deleted meanwhile (nothing is owed any more, so the payment would belong
// to nothing), it is taken back and refused. Both can be: nothing is lost, and the user sends the payment again.
const isOverpaid = async (userId, transaction) => (await amountsOf(userId, debtIdOf(transaction))).remaining < 0;

export async function keepPayment(userId, payment) {
  if (!(await isOverpaid(userId, payment))) return;
  await payment.deleteOne();
  throw paymentTooMuch();
}

// The same for a change of a payment or of the opening of a debt: it is put back to what it was
export async function saveDebtChanges(userId, transaction, changes) {
  const before = transaction.toObject({ depopulate: true });
  transaction.set(changes);
  await transaction.save();
  const movesDebt = changes.amount !== undefined || changes.debtId !== undefined;
  if (!movesDebt || !(await isOverpaid(userId, transaction))) return;

  transaction.set(Object.fromEntries(Object.keys(changes).map((field) => [field, before[field]])));
  await transaction.save();
  throw isOpening(transaction) ? belowPaid() : paymentTooMuch();
}

// The debts whose opening transaction is among these transactions, for a delete: an opening goes together with its debt,
// and only when every payment of that debt goes too (otherwise the payments would belong to nothing): DEBT_HAS_PAYMENTS.
// Returns the ids of the debts to delete.
export async function debtsClosedBy(userId, transactions) {
  const openings = transactions.filter(isOpening);
  if (openings.length === 0) return [];
  const leaving = new Set(transactions.map((transaction) => String(transaction._id)));
  const debtIds = openings.map(debtIdOf);
  const all = await Transaction.find({ userId, debtId: { $in: debtIds } }).select("_id").lean();
  if (all.some(({ _id }) => !leaving.has(String(_id)))) {
    throw httpError(409, "Delete the payments of this debt first, or delete the whole debt in Debts", "DEBT_HAS_PAYMENTS");
  }
  return debtIds;
}

export async function deleteDebtsById(userId, debtIds) {
  if (debtIds.length > 0) await Debt.deleteMany({ userId, _id: { $in: debtIds } });
}
