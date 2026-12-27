import type { z } from "zod";
import { cardsOf, withCards } from "../../core/cards.ts";
import { together } from "../../core/db/change.ts";
import { checkVersion } from "../../core/db/version.ts";
import { fail } from "../../core/errors.ts";
import type { Language } from "../../core/languages.ts";
import { VND } from "../../core/money/currency.ts";
import { dayNoon, vietnamDay } from "../../core/time/month.ts";
import { categoryNotAllowed, findSystemCategory, getCategory } from "../categories/categoryService.ts";
import { openBooks, type Books } from "../ledger/books.ts";
import { addTransaction, changeTransaction, removeTransactions } from "../ledger/store.ts";
import type { TransactionDoc, TransactionDocument } from "../transactions/Transaction.ts";
import { ensureDefaultWallet } from "../wallets/defaultWallet.ts";
import { WALLET_FIELDS, findUsableWallet } from "../wallets/walletService.ts";
import Debt, { type DebtDocument } from "./Debt.ts";
import { amountsFrom, amountsOf, checkOpening, dueTooEarly, findOwnedDebt, transactionsOf } from "./debtAmounts.ts";
import type { OpeningKind } from "./debtKinds.ts";
import type { debtChanges, newDebt, whichDebts } from "./debtSchema.ts";

// Debts ("Vay nợ"): money borrowed from someone (borrow, Đi vay) or lent to someone (lend, Cho vay).
// A debt is opened by one transaction of its kind (POST /debts) and paid back by payments (POST /transactions with a
// Trả nợ / Thu nợ category and the debtId, see debtPayments.ts). Its numbers come from those transactions (debtAmounts.ts).
// They are type "debt": they move money in their wallets, and no income or expense total counts them.

const CATEGORY_FIELDS = "name color icon type debtKind system";

// A debt category of the user for this kind (404 for a category of another user, 400 for another kind)
async function findDebtCategory(userId: string, categoryId: string, kind: OpeningKind) {
  const category = await getCategory(userId, categoryId);
  if (category.debtKind !== kind) throw categoryNotAllowed("This category cannot be used for this kind of debt");
  return category;
}

// The category and the wallet of a debt, and of its transactions, as the API shows them
async function loadCards(books: Books) {
  const [categories, wallets] = await together(books.categories, books.wallets);
  return { category: cardsOf(categories, CATEGORY_FIELDS), wallet: cardsOf(wallets, WALLET_FIELDS) };
}
type DebtCards = Awaited<ReturnType<typeof loadCards>>;

// The debt as the API returns it. date, wallet, note and category are those of its opening transaction.
function withAmounts(debt: DebtDocument, transactions: TransactionDocument[], cards: DebtCards) {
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
type ShownDebt = ReturnType<typeof withAmounts>;

// Open debts first: the nearest due date first (no due date after them), then the newest. Settled debts last, the most
// recently paid first.
function byUrgency(a: ShownDebt, b: ShownDebt): number {
  if (a.status !== b.status) return a.status === "open" ? -1 : 1;
  if (a.status === "settled") return Number(b.lastPaymentDate ?? b.date) - Number(a.lastPaymentDate ?? a.date);
  if (a.dueDate && b.dueDate) return Number(a.dueDate) - Number(b.dueDate) || Number(b.date) - Number(a.date);
  if (a.dueDate || b.dueDate) return a.dueDate ? -1 : 1;
  return Number(b.date) - Number(a.date);
}

export async function listDebts(userId: string, { status, kind }: z.output<typeof whichDebts> = {}, books = openBooks(userId)) {
  const [debts, transactions, cards] = await together(books.debts, books.debtTransactions, () => loadCards(books));
  const byDebt = Map.groupBy(transactions, ({ debtId }) => String(debtId));
  return debts
    .map((debt) => withAmounts(debt, byDebt.get(debt.id) ?? [], cards))
    .filter((debt) => (!kind || debt.kind === kind) && (!status || debt.status === status))
    .sort(byUrgency);
}

// What is still to pay back on the debts the user borrowed (payable) and to collect on the ones the user lent (receivable)
export async function debtTotals(userId: string, books: Books) {
  const open = await listDebts(userId, { status: "open" }, books);
  const sum = (kind: OpeningKind) => open.filter((debt) => debt.kind === kind).reduce((total, { remaining }) => total + remaining, 0);
  return { payable: sum("borrow"), receivable: sum("lend") };
}

// The debt with its history: every transaction of it, newest first
export async function getDebt(userId: string, id: string) {
  const [debt, transactions, cards] = await together(
    () => findOwnedDebt(userId, id),
    () => transactionsOf(userId, id),
    () => loadCards(openBooks(userId))
  );
  const history = transactions.map((transaction) => withCards(transaction.toJSON(), cards)).reverse();
  return { ...withAmounts(debt, transactions, cards), history };
}

// The debt and its first transaction (money in for borrow, out for lend). The category is the system one of the kind
// (Đi vay / Cho vay) unless the request names one of the user's own debt categories of that kind.
export async function createDebt(userId: string, data: z.output<typeof newDebt>, language: Language) {
  const { kind, person, amount, walletId, date = new Date(), dueDate, note = "", categoryId } = data;
  const category = categoryId ? await findDebtCategory(userId, categoryId, kind) : await findSystemCategory(userId, "debt", kind, language);
  const wallet = walletId ? await findUsableWallet(userId, walletId) : await ensureDefaultWallet(userId);
  if (dueDate && dueDate < vietnamDay(date)) throw dueTooEarly();

  const debt = await Debt.create({ userId, kind, person, dueDate: dueDate ? dayNoon(dueDate) : null });
  const own = { userId, debtId: debt._id, categoryId: category._id, walletId: wallet._id };
  await addTransaction({ ...own, type: "debt", debtKind: kind, amount, currency: VND, note, date });
  return getDebt(userId, debt.id);
}

// person and dueDate are the debt's own. amount, walletId, date, note and categoryId change its opening transaction.
export async function updateDebt(userId: string, id: string, { version, person, dueDate, ...changes }: z.output<typeof debtChanges>) {
  const debt = await findOwnedDebt(userId, id);
  await checkVersion(debt, version, () => getDebt(userId, id));
  const amounts = await amountsOf(userId, debt._id);
  const { opening } = amounts;
  if (!opening) throw fail("DEBT_NOT_FOUND", "Debt not found");

  if (person !== undefined) debt.person = person;
  if (dueDate !== undefined) debt.dueDate = dueDate ? dayNoon(dueDate) : null;
  checkOpening(debt, amounts, changes);
  if (changes.categoryId !== undefined) await findDebtCategory(userId, changes.categoryId, debt.kind);
  if (changes.walletId !== undefined && changes.walletId !== String(opening.walletId)) await findUsableWallet(userId, changes.walletId);

  // Those fields are kept in the transaction, but to whoever has the debt open they are its own: the version goes up for them too
  const isOpeningChanged = Object.keys(changes).length > 0;
  if (isOpeningChanged) debt.markModified("person");
  await debt.save();
  if (isOpeningChanged) await changeTransaction(opening, changes as Partial<TransactionDoc>);
  return getDebt(userId, id);
}

// The debt and every transaction of it go, so the wallets are as if it never happened (a debt entered by mistake)
export async function deleteDebt(userId: string, id: string) {
  const debt = await findOwnedDebt(userId, id);
  const deletedTransactions = await removeTransactions(userId, await transactionsOf(userId, id));
  await debt.deleteOne();
  return { _id: debt._id, deletedTransactions };
}
