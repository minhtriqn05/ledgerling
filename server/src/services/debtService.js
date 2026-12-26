import Debt from "../models/Debt.js";
import Category from "../models/Category.js";
import Transaction from "../models/Transaction.js";
import { httpError } from "../utils/httpError.js";
import { dayNoon, vietnamDay } from "../utils/month.js";
import { OPENING_KINDS, PAYMENT_KIND_OF } from "../utils/debtKinds.js";
import { findSystemCategory } from "./categoryService.js";
import { ensureDefaultWallet, findUsableWallet } from "./walletService.js";

// Debts ("Vay nợ"): money borrowed from someone (borrow, Đi vay) or lent to someone (lend, Cho vay).
// A debt is opened by one transaction of its kind (POST /debts) and paid back by payments (POST /transactions with a
// Trả nợ / Thu nợ category and the debtId). Its numbers come from those transactions:
//   principal = the opening amount, paid = the sum of the payments, remaining = principal - paid,
//   status = "settled" once nothing remains, "open" before.
// The transactions are type "debt": they move money in their wallets, and no income or expense total counts them.

const CATEGORY_FIELDS = "name color icon type debtKind system";
const WALLET_FIELDS = "name type color archived";
const DEBT_CURRENCY = "VND";

const isOpening = (transaction) => OPENING_KINDS.includes(transaction.debtKind);

// Filtering by userId as well means another user's debt looks like it does not exist (404)
export async function findOwnedDebt(userId, id) {
  const debt = await Debt.findOne({ _id: id, userId });
  if (!debt) throw httpError(404, "Debt not found", "DEBT_NOT_FOUND");
  return debt;
}

// A debt category of the user for this debt kind (404 for a category of another user, 400 for another kind)
async function findDebtCategory(userId, categoryId, debtKind) {
  const category = await Category.findOne({ _id: categoryId, userId, type: { $in: ["income", "expense", "debt"] } });
  if (!category) throw httpError(404, "Category not found", "CATEGORY_NOT_FOUND");
  if (category.type !== "debt" || category.debtKind !== debtKind) {
    throw httpError(400, "This category cannot be used for this kind of debt", "CATEGORY_NOT_ALLOWED");
  }
  return category;
}

// The transactions of some debts, oldest first, as a Map: debt id -> list. `except` leaves one transaction out
// (the payment that is being edited, so its old amount does not count).
async function transactionsOf(userId, debtIds, except) {
  const filter = { userId, debtId: { $in: debtIds } };
  if (except) filter._id = { $ne: except };
  const transactions = await Transaction.find(filter)
    .sort({ date: 1, createdAt: 1, _id: 1 })
    .populate("walletId", WALLET_FIELDS)
    .populate("categoryId", CATEGORY_FIELDS);
  const byDebt = new Map(debtIds.map((id) => [String(id), []]));
  for (const transaction of transactions) byDebt.get(String(transaction.debtId))?.push(transaction);
  return byDebt;
}

// The numbers of one debt, from its transactions
function amountsFrom(transactions) {
  const opening = transactions.find(isOpening) ?? null;
  const payments = transactions.filter((transaction) => !isOpening(transaction));
  const principal = transactions.filter(isOpening).reduce((sum, transaction) => sum + transaction.amount, 0);
  const paid = payments.reduce((sum, transaction) => sum + transaction.amount, 0);
  return { opening, payments, principal, paid, remaining: principal - paid };
}

// What is still to pay back (or to collect) on one debt. `except`: a payment that is not counted.
export async function amountsOfDebt(userId, debt, except) {
  const byDebt = await transactionsOf(userId, [debt._id], except);
  return amountsFrom(byDebt.get(String(debt._id)));
}

// The debt as the API returns it. date, wallet, note and category are those of its opening transaction.
function withAmounts(debt, transactions) {
  const { opening, payments, principal, paid, remaining } = amountsFrom(transactions);
  return {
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
export async function listDebts(userId, { status, kind } = {}) {
  const filter = { userId };
  if (kind) filter.kind = kind;
  const debts = await Debt.find(filter);
  const byDebt = await transactionsOf(userId, debts.map((debt) => debt._id));
  const list = debts.map((debt) => withAmounts(debt, byDebt.get(String(debt._id))));
  return sortDebts(status ? list.filter((debt) => debt.status === status) : list);
}

// What is still to pay back on the debts the user borrowed (payable) and to collect on the ones the user lent (receivable)
export async function debtTotals(userId) {
  const open = await listDebts(userId, { status: "open" });
  const sum = (kind) => open.filter((debt) => debt.kind === kind).reduce((total, debt) => total + debt.remaining, 0);
  return { payable: sum("borrow"), receivable: sum("lend") };
}

// The debt with its history: every transaction of it, newest first
export async function getDebt(userId, id) {
  const debt = await findOwnedDebt(userId, id);
  const transactions = (await transactionsOf(userId, [debt._id])).get(String(debt._id));
  return { ...withAmounts(debt, transactions), history: [...transactions].reverse() };
}

const dueTooEarly = () => httpError(400, "The due date cannot be before the day of the debt", "DUE_BEFORE_DATE");
const paymentTooEarly = () => httpError(400, "A payment cannot be dated before the day of its debt", "PAYMENT_BEFORE_DEBT");
export const belowPaid = () => httpError(400, "The amount cannot be less than what was already paid", "DEBT_BELOW_PAID");
export const paymentTooMuch = () => httpError(400, "The amount is more than what is left of this debt", "PAYMENT_TOO_MUCH");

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
      currency: DEBT_CURRENCY,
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
// day. `amounts` comes from amountsOfDebt; `amount` and `date` are the new values, undefined when they stay as they are.
export function checkOpening(debt, { opening, paid, payments }, { amount, date }) {
  if (amount !== undefined && amount < paid) throw belowPaid();
  const day = vietnamDay(date ?? opening.date);
  if (debt.dueDate && vietnamDay(debt.dueDate) < day) throw dueTooEarly();
  if (payments.length > 0 && vietnamDay(payments[0].date) < day) throw paymentTooEarly(); // the oldest one comes first
}

// person and dueDate are the debt's own. amount, walletId, date, note and categoryId change its opening transaction.
// The amount cannot go below what was already paid back, so "remaining" never goes below 0.
export async function updateDebt(userId, id, changes) {
  const debt = await findOwnedDebt(userId, id);
  const amounts = await amountsOfDebt(userId, debt);
  const { opening } = amounts;
  if (!opening) throw httpError(404, "Debt not found", "DEBT_NOT_FOUND");

  const openingChanges = {};
  if (changes.amount !== undefined) openingChanges.amount = changes.amount;
  if (changes.walletId !== undefined && changes.walletId !== String(opening.walletId?._id)) {
    openingChanges.walletId = (await findUsableWallet(userId, changes.walletId))._id;
  }
  if (changes.categoryId !== undefined) openingChanges.categoryId = (await findDebtCategory(userId, changes.categoryId, debt.kind))._id;
  if (changes.date !== undefined) openingChanges.date = changes.date;
  if (changes.note !== undefined) openingChanges.note = changes.note;

  if (changes.person !== undefined) debt.person = changes.person;
  if (changes.dueDate !== undefined) debt.dueDate = changes.dueDate ? dayNoon(changes.dueDate) : null;
  checkOpening(debt, amounts, openingChanges);

  if (Object.keys(openingChanges).length > 0) {
    const before = opening.toObject({ depopulate: true });
    opening.set(openingChanges);
    await opening.save();
    // A payment that arrived at the same moment was checked against the old amount: then this change is undone
    if (openingChanges.amount !== undefined && (await isOverpaid(userId, debt._id))) {
      opening.set(Object.fromEntries(Object.keys(openingChanges).map((field) => [field, before[field]])));
      await opening.save();
      throw belowPaid();
    }
  }
  await debt.save();
  return getDebt(userId, debt._id);
}

// The debt and every transaction of it go, so the wallets are as if it never happened (a debt entered by mistake)
export async function deleteDebt(userId, id) {
  const debt = await findOwnedDebt(userId, id);
  const { deletedCount } = await Transaction.deleteMany({ userId, debtId: debt._id });
  await debt.deleteOne();
  return { _id: debt._id, deletedTransactions: deletedCount };
}

// ----- payments, for transactionService -----

// A payment of this kind (repay or collect) for this debt, of this amount and date: the debt must be the user's, of the
// kind the payment pays back (Trả nợ pays a debt the user borrowed, Thu nợ one the user lent), the amount cannot be more
// than what remains, and the date cannot be before the day of the debt. `except`: the payment being edited, whose old
// amount is not counted. Returns the debt.
export async function checkPayment(userId, { debtId, paymentKind, amount, date, except }) {
  const debt = await findOwnedDebt(userId, debtId);
  if (PAYMENT_KIND_OF[debt.kind] !== paymentKind) {
    throw httpError(400, "This category cannot pay back this debt", "DEBT_KIND_MISMATCH");
  }
  const { opening, remaining } = await amountsOfDebt(userId, debt, except);
  if (amount > remaining) throw paymentTooMuch();
  if (opening && vietnamDay(date) < vietnamDay(opening.date)) throw paymentTooEarly();
  return debt;
}

// After a debt transaction was saved or changed: true when requests sent at the same moment together went past what
// remained, or when the debt was deleted meanwhile (nothing is owed any more, so the payment would belong to nothing)
export async function isOverpaid(userId, debtId) {
  return (await amountsOfDebt(userId, { _id: debtId })).remaining < 0;
}

// The debts whose opening transaction is among these transactions, for a delete: an opening goes together with its debt,
// and only when every payment of that debt goes too (otherwise the payments would belong to nothing): DEBT_HAS_PAYMENTS.
// Returns the ids of the debts to delete.
export async function debtsClosedBy(userId, transactions) {
  const openings = transactions.filter(isOpening);
  if (openings.length === 0) return [];
  const leaving = new Set(transactions.map((transaction) => String(transaction._id)));
  const debtIds = openings.map((transaction) => transaction.debtId._id ?? transaction.debtId);
  const byDebt = await transactionsOf(userId, debtIds);
  for (const list of byDebt.values()) {
    if (list.some((transaction) => !leaving.has(String(transaction._id)))) {
      throw httpError(409, "Delete the payments of this debt first, or delete the whole debt in Debts", "DEBT_HAS_PAYMENTS");
    }
  }
  return debtIds;
}

export async function deleteDebtsById(userId, debtIds) {
  if (debtIds.length > 0) await Debt.deleteMany({ userId, _id: { $in: debtIds } });
}
