import Category from "../models/Category.js";
import Transaction from "../models/Transaction.js";
import { httpError } from "../utils/httpError.js";
import { findUsualCategory } from "./categoryService.js";
import { debtsClosedBy, deleteDebtsById } from "./debtService.js";
import { ensureDefaultWallet } from "./defaultWallet.js";

// Many transactions with one request: the CSV import, and the actions on the selected lines of the list.

// Saves the good rows of a CSV import. `rows` are the cleaned rows from validateImportTransactions and `errors`
// the rows it already refused. A row whose category (name + type) is not one of the user's categories is
// refused here: categories are never created by an import. Only the good rows are saved.
// A row is income or expense (the validation refuses other types), so it never matches a debt or the savings category.
export async function importTransactions(userId, rows, errors) {
  const categories = await Category.find({ userId }).select("name type").lean();
  const byNameAndType = new Map(categories.map((c) => [`${c.type}:${c.name.toLowerCase()}`, c]));

  // A CSV file does not name a wallet, so the rows go to the default wallet
  const wallet = rows.length > 0 ? await ensureDefaultWallet(userId) : null;
  const docs = [];
  const allErrors = [...errors];
  for (const { row, categoryName, ...data } of rows) {
    const category = byNameAndType.get(`${data.type}:${categoryName.toLowerCase()}`);
    if (!category) {
      allErrors.push({
        row,
        message: `Category "${categoryName}" (${data.type}) not found`,
        code: "IMPORT_CATEGORY_NOT_FOUND",
        params: { name: categoryName, type: data.type },
      });
      continue;
    }
    docs.push({ ...data, userId, categoryId: category._id, walletId: wallet._id });
  }

  if (docs.length > 0) await Transaction.insertMany(docs);
  allErrors.sort((a, b) => a.row - b.row);
  return { imported: docs.length, failed: allErrors.length, errors: allErrors };
}

// A bulk action is all or nothing: when one of the ids is not a transaction of the user (another user's, or one
// that does not exist), the answer is a 404 and nothing changes. Both cases get the same answer, so it never tells
// whether another user's id exists. `ids` has no duplicates (the request validation removed them).
async function findAllOwned(userId, ids) {
  const transactions = await Transaction.find({ _id: { $in: ids }, userId }).select("type debtKind debtId goalId");
  if (transactions.length !== ids.length) throw httpError(404, "Transaction not found", "TRANSACTION_NOT_FOUND");
  return transactions;
}

// Deletes the listed transactions of the user. Returns how many were deleted.
// A savings line is taken back one at a time (each one checks its goal), so a selection with one is refused (409) and
// nothing changes. The opening of a debt goes with its debt, when every payment of that debt is in the selection too.
export async function bulkDeleteTransactions(userId, ids) {
  const transactions = await findAllOwned(userId, ids);
  if (transactions.some((t) => t.goalId)) {
    throw httpError(409, "The selection has savings lines: they are deleted one at a time", "SAVINGS_IN_SELECTION");
  }
  const debtIds = await debtsClosedBy(userId, transactions);
  const result = await Transaction.deleteMany({ _id: { $in: ids }, userId });
  await deleteDebtsById(userId, debtIds);
  return { deleted: result.deletedCount };
}

// Moves the listed transactions of the user to another category of the user and copies the category's type to them.
// Returns how many transactions really changed: one that already has the category is left alone (and not counted),
// which also keeps its updatedAt. Only usual income and expense transactions move, to an income or expense category:
// a debt transaction or a savings line keeps its category (409, nothing changes).
export async function bulkChangeCategory(userId, ids, categoryId) {
  const category = await findUsualCategory(userId, categoryId);
  const transactions = await findAllOwned(userId, ids);
  if (transactions.some((t) => t.type === "debt" || t.goalId)) {
    throw httpError(409, "Debt transactions and savings lines keep their category", "LOCKED_IN_SELECTION");
  }

  const result = await Transaction.updateMany(
    { _id: { $in: ids }, userId, categoryId: { $ne: category._id } },
    { $set: { categoryId: category._id, type: category.type } }
  );
  return { updated: result.modifiedCount };
}
