import Transaction from "../models/Transaction.js";
import { httpError } from "../utils/httpError.js";
import { notifyBudgetThresholds } from "./budgetAlertService.js";
import { categoryNotAllowed, findOwnedCategory, findUsualCategory } from "./categoryService.js";
import { removeContribution } from "./contributionService.js";
import {
  checkDebtChanges,
  debtsClosedBy,
  deleteDebtsById,
  keepPayment,
  newPaymentFields,
  noDebtHere,
  saveDebtChanges,
} from "./debtService.js";
import { ensureDefaultWallet } from "./defaultWallet.js";
import { WALLET_FIELDS, findUsableWallet } from "./walletService.js";

// One transaction: read, create, change, delete. The list and the export are in transactionListService.js, the import and
// the bulk actions in transactionBulkService.js.

// The category, the wallet, the debt (who) and the savings goal (for what), instead of just their ids
export const RELATIONS = [
  { path: "categoryId", select: "name color icon" },
  { path: "walletId", select: WALLET_FIELDS },
  { path: "debtId", select: "person kind dueDate" },
  { path: "goalId", select: "name color" },
];

// A transaction saved before wallets existed has no walletId and counts in the default wallet, so the answer says that too.
// Only the answer changes, the document stays as it is. Transactions that have a wallet are returned untouched.
export async function withDefaultWallet(userId, transactions) {
  if (transactions.every((t) => t.walletId)) return transactions;
  const { _id, name, type, color, archived } = await ensureDefaultWallet(userId);
  const wallet = { _id, name, type, color, archived };
  return transactions.map((t) => (t.walletId ? t : { ...t.toJSON(), wallet }));
}

const savingsLocked = () => httpError(409, "A savings line cannot be edited. Delete it and add it again", "TRANSACTION_LOCKED");

// Filtering by userId as well means another user's transaction looks like it does not exist (404)
async function findOwned(userId, id) {
  const transaction = await Transaction.findOne({ _id: id, userId }).populate(RELATIONS);
  if (!transaction) throw httpError(404, "Transaction not found", "TRANSACTION_NOT_FOUND");
  return transaction;
}

export async function getTransaction(userId, id) {
  const [transaction] = await withDefaultWallet(userId, [await findOwned(userId, id)]);
  return transaction;
}

// A transaction with an income or expense category is the usual kind; a debt category makes it a debt payment
// (debtService.newPaymentFields). The savings category is never chosen by hand: its lines come from the savings routes.
export async function createTransaction(userId, { debtId, ...data }) {
  const category = await findOwnedCategory(userId, data.categoryId);
  // Every new transaction gets a wallet: the chosen one, or the default wallet when the request names none
  const wallet = data.walletId ? await findUsableWallet(userId, data.walletId) : await ensureDefaultWallet(userId);

  if (category.type === "saving") throw categoryNotAllowed("Money is set aside on the Savings page");
  const isPayment = category.type === "debt";
  if (debtId && !isPayment) throw noDebtHere();
  const debtFields = isPayment ? await newPaymentFields(userId, category, { debtId, ...data }) : {};

  // type is copied from the category so it can never disagree with it
  const transaction = await Transaction.create({ ...data, ...debtFields, userId, type: category.type, walletId: wallet._id });
  if (isPayment) await keepPayment(userId, transaction);
  await notifyBudgetThresholds(userId, transaction);
  return transaction.populate(RELATIONS);
}

export async function updateTransaction(userId, id, changes) {
  const transaction = await findOwned(userId, id);
  if (transaction.goalId) throw savingsLocked();

  const isDebt = transaction.type === "debt";
  if (isDebt) {
    await checkDebtChanges(userId, transaction, changes);
  } else if (changes.debtId !== undefined) {
    throw noDebtHere();
  } else if (changes.categoryId !== undefined) {
    // A usual transaction cannot become a debt or a savings line by an edit: it has no debt or goal
    transaction.type = (await findUsualCategory(userId, changes.categoryId)).type;
  }
  // Moving to another wallet needs one that takes new money. Keeping an archived wallet is fine, so the
  // note of an old transaction can still be edited.
  if (changes.walletId !== undefined && changes.walletId !== String(transaction.walletId?._id)) {
    await findUsableWallet(userId, changes.walletId);
  }

  if (isDebt) {
    await saveDebtChanges(userId, transaction, changes);
  } else {
    transaction.set(changes);
    await transaction.save();
  }
  await notifyBudgetThresholds(userId, transaction);
  // populate again: the category, the wallet or the debt may have changed
  await transaction.populate(RELATIONS);
  const [updated] = await withDefaultWallet(userId, [transaction]);
  return updated;
}

// Deleting a savings line takes its contribution back from the goal, with the same rules as on the Savings page. The
// opening of a debt goes together with its debt, and only when its payments go too.
export async function deleteTransaction(userId, id, language) {
  const transaction = await findOwned(userId, id);
  if (transaction.goalId) {
    await removeContribution(userId, transaction.goalId._id, transaction._id, language);
    return { _id: transaction._id };
  }
  const debtIds = await debtsClosedBy(userId, [transaction]);
  await transaction.deleteOne();
  await deleteDebtsById(userId, debtIds);
  return { _id: transaction._id };
}
