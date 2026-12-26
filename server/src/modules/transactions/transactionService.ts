import { checkVersion } from "../../core/db/version.ts";
import { fail } from "../../core/errors.ts";
import { say } from "../../core/events/events.ts";
import type { Language } from "../../core/languages.ts";
import { VND } from "../../core/money/currency.ts";
import { vietnamDay } from "../../core/time/month.ts";
import { categoryNotAllowed, findOwnedCategory, findUsualCategory } from "../categories/categoryService.ts";
import { checkDebtChanges, closeDebts, newPaymentFields, noDebtHere } from "../debts/debtPayments.ts";
import { addTransaction, changeTransaction, removeTransactions } from "../ledger/store.ts";
import { removeContribution } from "../savings/contributionService.ts";
import { ensureDefaultWallet } from "../wallets/defaultWallet.ts";
import { WALLET_FIELDS, findUsableWallet } from "../wallets/walletService.ts";
import Transaction, { type TransactionDocument } from "./Transaction.ts";
import type { NewTransaction, TransactionChanges } from "./transactionSchema.ts";

// One transaction: read, create, change, delete. The list and the export are in transactionListService.ts, the import and
// the bulk actions in transactionBulkService.ts.

// The category, the wallet, the debt (who) and the savings goal (for what), instead of just their ids
export const RELATIONS = [
  { path: "categoryId", select: "name color icon" },
  { path: "walletId", select: WALLET_FIELDS },
  { path: "debtId", select: "person kind dueDate" },
  { path: "goalId", select: "name color" },
];

// A transaction saved before wallets existed has no walletId and counts in the default wallet, so the answer says that too.
// Only the answer changes, the document stays as it is.
export async function withDefaultWallet(userId: string, transactions: TransactionDocument[]) {
  if (transactions.every(({ walletId }) => walletId)) return transactions;
  const { _id, name, type, color, archived } = await ensureDefaultWallet(userId);
  const wallet = { _id, name, type, color, archived };
  return transactions.map((transaction) => (transaction.walletId ? transaction : { ...transaction.toJSON(), wallet }));
}

async function shown(userId: string, transaction: TransactionDocument) {
  const [answer] = await withDefaultWallet(userId, [await transaction.populate(RELATIONS)]);
  return answer;
}

// Filtering by userId as well means another user's transaction looks like it does not exist (404)
async function findOwned(userId: string, id: string): Promise<TransactionDocument> {
  const transaction = await Transaction.findOne({ _id: id, userId });
  if (!transaction) throw fail("TRANSACTION_NOT_FOUND", "Transaction not found");
  return transaction;
}

export const getTransaction = async (userId: string, id: string) => shown(userId, await findOwned(userId, id));

// An expense can use up its budget (notifications/budgetAlerts.ts). A budget is in VND.
function tellBudgets({ type, currency, categoryId, date }: TransactionDocument) {
  if (type === "expense" && currency === VND) say("spent", { categoryId: String(categoryId), month: vietnamDay(date).slice(0, 7) });
}

// A transaction with an income or expense category is the usual kind; a debt category makes it a debt payment
// (debtService.newPaymentFields). The savings category is never chosen by hand: its lines come from the savings routes.
export async function createTransaction(userId: string, { debtId, walletId, ...data }: NewTransaction) {
  // Sent again: it is there already. The writes of one user wait for each other, so two at once cannot both miss it.
  const sentBefore = data.clientId && (await Transaction.findOne({ userId, clientId: data.clientId }));
  if (sentBefore) return shown(userId, sentBefore);

  const category = await findOwnedCategory(userId, data.categoryId);
  // Every new transaction gets a wallet: the chosen one, or the default wallet when the request names none
  const wallet = walletId ? await findUsableWallet(userId, walletId) : await ensureDefaultWallet(userId);

  if (category.type === "saving") throw categoryNotAllowed("Money is set aside on the Savings page");
  const isPayment = category.type === "debt";
  if (debtId && !isPayment) throw noDebtHere();
  const payment = isPayment ? await newPaymentFields(userId, category, { debtId, ...data }) : {};

  // type is copied from the category so it can never disagree with it
  const transaction = await addTransaction({ ...data, ...payment, userId, type: category.type, walletId: wallet._id });
  tellBudgets(transaction);
  return transaction.populate(RELATIONS);
}

export async function updateTransaction(userId: string, id: string, { version, ...changes }: TransactionChanges & { version?: number }) {
  const transaction = await findOwned(userId, id);
  if (transaction.goalId) throw fail("TRANSACTION_LOCKED", "A savings line cannot be edited. Delete it and add it again");
  await checkVersion(transaction, version, () => shown(userId, transaction));

  let { type } = transaction;
  if (type === "debt") {
    await checkDebtChanges(userId, transaction, changes);
  } else if (changes.debtId !== undefined) {
    throw noDebtHere();
  } else if (changes.categoryId !== undefined) {
    // A usual transaction cannot become a debt or a savings line by an edit: it has no debt or goal
    ({ type } = await findUsualCategory(userId, changes.categoryId));
  }
  // Moving to another wallet needs one that takes new money. Keeping an archived wallet is fine, so the note of an old
  // transaction can still be edited.
  if (changes.walletId !== undefined && changes.walletId !== String(transaction.walletId)) await findUsableWallet(userId, changes.walletId);

  await changeTransaction(transaction, { ...changes, type });
  tellBudgets(transaction);
  return shown(userId, transaction);
}

// Deleting a savings line takes its contribution back from the goal, with the same rules as on the Savings page. The
// opening of a debt goes together with its debt, and only when its payments go too.
export async function deleteTransaction(userId: string, id: string, language: Language) {
  const transaction = await findOwned(userId, id);
  if (transaction.goalId) {
    await removeContribution(userId, String(transaction.goalId), transaction.id, language);
  } else {
    await closeDebts(userId, [transaction]);
    await removeTransactions(userId, [transaction]);
  }
  return { _id: transaction._id };
}
