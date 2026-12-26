import { ApiError, fail } from "../../core/errors.ts";
import Category from "../categories/Category.ts";
import { findUsualCategory } from "../categories/categoryService.ts";
import { closeDebts } from "../debts/debtPayments.ts";
import { addTransactions, changeTransactions, removeTransactions } from "../ledger/store.ts";
import { ensureDefaultWallet } from "../wallets/defaultWallet.ts";
import Transaction, { type TransactionDoc } from "./Transaction.ts";
import type { ImportedRow } from "./transactionSchema.ts";

// Many transactions with one request: the CSV import, and the actions on the selected lines of the list.

interface RowProblem {
  row: number;
  message: string;
  code: string;
  params?: { name: string; type: string };
}

// Saves the good rows of a CSV file and lists the others. A row whose category (name and type) is not one of the user's
// categories is refused: an import never creates one. A row is income or expense (transactionSchema.ts), so it never matches
// a debt or the savings category.
export async function importTransactions(userId: string, rows: readonly (ImportedRow | ApiError)[]) {
  const categories = await Category.find({ userId }).select("name type").lean();
  const byNameAndType = new Map(categories.map(({ _id, name, type }) => [`${type}:${name.toLowerCase()}`, _id]));

  const good: Partial<TransactionDoc>[] = [];
  const errors: RowProblem[] = [];
  rows.forEach((read, index) => {
    const row = index + 1;
    if (read instanceof ApiError) return errors.push({ row, message: read.message, code: read.code });
    const { category: name, ...data } = read;
    const categoryId = byNameAndType.get(`${data.type}:${name.toLowerCase()}`);
    if (categoryId) return good.push({ ...data, categoryId });
    return errors.push({
      row,
      message: `Category "${name}" (${data.type}) not found`,
      code: "IMPORT_CATEGORY_NOT_FOUND",
      params: { name, type: data.type },
    });
  });

  if (good.length > 0) {
    // A CSV file does not name a wallet
    const { _id: walletId } = await ensureDefaultWallet(userId);
    await addTransactions(good.map((data) => ({ ...data, userId, walletId })));
  }
  return { imported: good.length, failed: errors.length, errors };
}

// A bulk action is all or nothing: when one of the ids is not a transaction of the user (another user's, or one that does
// not exist), the answer is a 404 and nothing changes. Both cases get the same answer, so it never tells whether another
// user's id exists. ids: each one once (transactionSchema.ts).
async function findAllOwned(userId: string, ids: readonly string[]) {
  const transactions = await Transaction.find({ _id: { $in: ids }, userId }).select("type debtKind debtId goalId categoryId date");
  if (transactions.length !== ids.length) throw fail("TRANSACTION_NOT_FOUND", "Transaction not found");
  return transactions;
}

// A savings line is taken back one at a time (each one checks its goal), so a selection with one is refused. The opening of
// a debt goes with its debt, when every payment of that debt is in the selection too.
export async function bulkDelete(userId: string, ids: readonly string[]) {
  const transactions = await findAllOwned(userId, ids);
  if (transactions.some(({ goalId }) => goalId)) {
    throw fail("SAVINGS_IN_SELECTION", "The selection has savings lines: they are deleted one at a time");
  }
  await closeDebts(userId, transactions);
  return { deleted: await removeTransactions(userId, transactions) };
}

// Moves transactions to another category and copies its type to them. One that already has the category is left alone and
// not counted, which also keeps its updatedAt. Only usual income and expense transactions move: a debt transaction or a
// savings line keeps its category.
export async function bulkChangeCategory(userId: string, ids: readonly string[], categoryId: string) {
  const { _id, type } = await findUsualCategory(userId, categoryId);
  const transactions = await findAllOwned(userId, ids);
  if (transactions.some((one) => one.type === "debt" || one.goalId)) {
    throw fail("LOCKED_IN_SELECTION", "Debt transactions and savings lines keep their category");
  }
  const moving = transactions.filter((one) => !one.categoryId.equals(_id));
  return { updated: await changeTransactions(userId, moving, { categoryId: _id, type }) };
}
