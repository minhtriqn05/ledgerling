import Transaction from "../models/Transaction.js";
import Category from "../models/Category.js";
import { httpError } from "../utils/httpError.js";
import { buildCsv } from "../utils/csv.js";
import { escapeRegex } from "../utils/regex.js";
import { OPENING_KINDS, PAYMENT_KINDS } from "../utils/debtKinds.js";
import { notifyBudgetThresholds } from "./notificationService.js";
import { processDueRules } from "./recurringService.js";
import { ensureDefaultWallet, findOwnedWallet, findUsableWallet } from "./walletService.js";
import {
  amountsOfDebt,
  belowPaid,
  checkOpening,
  checkPayment,
  debtsClosedBy,
  deleteDebtsById,
  findOwnedDebt,
  isOverpaid,
  paymentTooMuch,
} from "./debtService.js";
import { removeContribution } from "./goalService.js";
import { currentMonth, dayStart, formatVietnamDateTime, monthRange, nextDayStart } from "../utils/month.js";

// Shows the category's name and color instead of just its id
const CATEGORY_FIELDS = "name color icon";
// The same for the wallet, the debt (who) and the savings goal (for what)
const WALLET_FIELDS = "name type color archived";
const RELATIONS = [
  { path: "categoryId", select: CATEGORY_FIELDS },
  { path: "walletId", select: WALLET_FIELDS },
  { path: "debtId", select: "person kind dueDate" },
  { path: "goalId", select: "name color" },
];
// A debt is in VND, like the wallets that hold its money
const DEBT_CURRENCY = "VND";

// A transaction saved before wallets existed has no walletId and counts in the default wallet, so the answer says that too.
// Only the answer changes, the document stays as it is. Transactions that have a wallet are returned untouched.
async function withDefaultWallet(userId, transactions) {
  if (transactions.every((t) => t.walletId)) return transactions;
  const { _id, name, type, color, archived } = await ensureDefaultWallet(userId);
  const wallet = { _id, name, type, color, archived };
  return transactions.map((t) => (t.walletId ? t : { ...t.toJSON(), wallet }));
}

// The category must belong to the same user, otherwise it looks like it does not exist (404)
async function findOwnedCategory(userId, categoryId) {
  const category = await Category.findOne({ _id: categoryId, userId }).select("type debtKind").lean();
  if (!category) throw httpError(404, "Category not found", "CATEGORY_NOT_FOUND");
  return category;
}

const notAllowed = (message = "This category cannot be used here") => httpError(400, message, "CATEGORY_NOT_ALLOWED");
const noDebtHere = () => httpError(400, "Only a debt payment can name a debt");
const debtInVnd = () => httpError(400, "A debt is always in VND", "CURRENCY_INVALID");
const savingsLocked = () => httpError(409, "A savings line cannot be edited. Delete it and add it again", "TRANSACTION_LOCKED");

// _id comes last so two transactions with the same date or amount always keep the same order
// and never jump between pages
const SORTS = {
  "-date": { date: -1, createdAt: -1, _id: -1 },
  date: { date: 1, createdAt: 1, _id: 1 },
  "-amount": { amount: -1, date: -1, _id: -1 },
  amount: { amount: 1, date: -1, _id: -1 },
};

// from / to (whole days, Vietnam time) replace the month; with none of them, the current month is used
function dateFilter({ month, from, to }) {
  if (!from && !to) {
    const range = monthRange(month ?? currentMonth());
    return { $gte: range.from, $lt: range.to };
  }
  const date = {};
  if (from) date.$gte = dayStart(from);
  if (to) date.$lt = nextDayStart(to); // "to" includes the whole day
  return date;
}

// The MongoDB filter shared by the list and the export. userId always comes from the token.
// A wallet or a category of another user is a 404. The default wallet also has the transactions without a walletId
// ($in with null finds them).
async function buildFilter(userId, { type, categoryId, walletId, q, tag, ...range }) {
  const filter = { userId, date: dateFilter(range) };
  if (walletId) {
    const wallet = await findOwnedWallet(userId, walletId);
    filter.walletId = wallet.isDefault ? { $in: [wallet._id, null] } : wallet._id;
  }
  if (type) filter.type = type;
  if (categoryId) filter.categoryId = (await findOwnedCategory(userId, categoryId))._id;
  if (tag) filter.tags = tag; // matches when the tag is one of the transaction's tags
  if (q) filter.note = { $regex: escapeRegex(q), $options: "i" };
  return filter;
}

// query = req.listQuery, already checked and with defaults (see validateListTransactions).
// The recurring transactions that are due are created first, so they are in the list.
export async function listTransactions(userId, query) {
  await processDueRules(userId);
  const { sort, page, limit } = query;
  const filter = await buildFilter(userId, query);

  // One query for the page, one for the total; they run at the same time
  const [items, total] = await Promise.all([
    Transaction.find(filter)
      .sort(SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .populate(RELATIONS),
    Transaction.countDocuments(filter),
  ]);

  return { items: await withDefaultWallet(userId, items), meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

// A file bigger than this is cut off (the newest / first rows of the chosen sort are kept)
export const EXPORT_MAX_ROWS = 5000;

const CSV_HEADER = ["Date", "Type", "Category", "Amount", "Currency", "Note", "Tags"];

// Same filters and sort as the list, but no paging. Returns { filename, csv }.
export async function exportTransactions(userId, query) {
  const transactions = await Transaction.find(await buildFilter(userId, query))
    .sort(SORTS[query.sort])
    .limit(EXPORT_MAX_ROWS)
    .populate("categoryId", CATEGORY_FIELDS)
    .lean();

  const rows = transactions.map((t) => [
    formatVietnamDateTime(t.date),
    t.type,
    t.categoryId?.name ?? "",
    t.amount,
    t.currency,
    t.note,
    (t.tags ?? []).join(";"), // a transaction saved before tags existed has none
  ]);

  // "ledgerling-2026-10.csv" for a month, "ledgerling-2026-10-01_2026-10-31.csv" for a date range
  const period =
    query.from || query.to
      ? `${query.from ?? "start"}_${query.to ?? "end"}`
      : (query.month ?? currentMonth());

  return { filename: `ledgerling-${period}.csv`, csv: buildCsv(CSV_HEADER, rows) };
}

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

// The id of a populated relation, or the id itself
const idOf = (value) => String(value?._id ?? value);

// A transaction with an income or expense category is the usual kind. A debt category makes it a debt payment:
// - Trả nợ / Thu nợ (repay, collect) need the debt they pay back (debtId) and cannot pay more than what is left of it
// - Đi vay / Cho vay open a debt, which is done with POST /debts (the debt needs a person)
// The savings category is never chosen by hand: its lines come from the savings routes.
export async function createTransaction(userId, data) {
  const category = await findOwnedCategory(userId, data.categoryId);
  const { debtId, ...fields } = data;
  // Every new transaction gets a wallet: the chosen one, or the default wallet when the request names none
  const wallet = data.walletId ? await findUsableWallet(userId, data.walletId) : await ensureDefaultWallet(userId);
  // type is copied from the category so it can never disagree with it
  const doc = { ...fields, userId, type: category.type, walletId: wallet._id };

  if (category.type === "saving") throw notAllowed("Money is set aside on the Savings page");
  if (category.type === "debt") {
    if (!PAYMENT_KINDS.includes(category.debtKind)) throw notAllowed("A new loan or debt is created in Debts");
    if (!debtId) throw httpError(400, "Choose the debt this payment is for", "DEBT_REQUIRED");
    if (data.currency && data.currency !== DEBT_CURRENCY) throw debtInVnd();
    await checkPayment(userId, { debtId, paymentKind: category.debtKind, amount: data.amount, date: data.date ?? new Date() });
    Object.assign(doc, { debtKind: category.debtKind, debtId, currency: DEBT_CURRENCY });
  } else if (debtId) {
    throw noDebtHere();
  }

  const transaction = await Transaction.create(doc);
  // Two payments sent at the same moment can both pass the check above. It is made again now that this one is saved: a
  // payment that finds the debt paid back too much is taken back and refused (both can be: nothing is lost, and the user
  // sends the payment again).
  if (transaction.debtId && (await isOverpaid(userId, debtId))) {
    await transaction.deleteOne();
    throw paymentTooMuch();
  }
  await notifyBudgetThresholds(userId, transaction);
  return transaction.populate(RELATIONS);
}

// The checks of an edit of a debt transaction. It stays a transaction of its debt kind (a Trả nợ can move to another
// Trả nợ category, never to an expense). The opening of a debt keeps to its payments and its due date (checkOpening); a
// payment cannot pay more than what is left (without its own old amount) or be before the day of its debt.
async function checkDebtChanges(userId, transaction, changes) {
  if (changes.currency !== undefined && changes.currency !== DEBT_CURRENCY) throw debtInVnd();
  if (changes.categoryId !== undefined) {
    const category = await findOwnedCategory(userId, changes.categoryId);
    if (category.type !== "debt" || category.debtKind !== transaction.debtKind) {
      throw notAllowed("This category cannot be used for this transaction");
    }
  }

  const debtId = changes.debtId ?? idOf(transaction.debtId);
  if (OPENING_KINDS.includes(transaction.debtKind)) {
    if (changes.debtId !== undefined) throw noDebtHere();
    const debt = await findOwnedDebt(userId, debtId);
    checkOpening(debt, await amountsOfDebt(userId, debt), changes);
  } else if (changes.amount !== undefined || changes.date !== undefined || changes.debtId !== undefined) {
    const { amount, date } = { amount: transaction.amount, date: transaction.date, ...changes };
    await checkPayment(userId, { debtId, paymentKind: transaction.debtKind, amount, date, except: transaction._id });
  }
}

export async function updateTransaction(userId, id, changes) {
  const transaction = await findOwned(userId, id);
  if (transaction.goalId) throw savingsLocked();

  if (transaction.type === "debt") {
    await checkDebtChanges(userId, transaction, changes);
  } else {
    if (changes.debtId !== undefined) throw noDebtHere();
    if (changes.categoryId !== undefined) {
      const category = await findOwnedCategory(userId, changes.categoryId);
      // A usual transaction cannot become a debt or a savings line by an edit: it has no debt or goal
      if (category.type === "debt" || category.type === "saving") throw notAllowed();
      transaction.type = category.type;
    }
  }
  // Moving to another wallet needs one that takes new money. Keeping an archived wallet is fine, so the
  // note of an old transaction can still be edited.
  if (changes.walletId !== undefined && changes.walletId !== String(transaction.walletId?._id)) {
    await findUsableWallet(userId, changes.walletId);
  }

  const before = transaction.toObject({ depopulate: true });
  transaction.set(changes);
  await transaction.save();
  // The same second check as for a new payment: a payment made or changed at the same moment can have passed the first one
  // too. Then this change is undone.
  const movesDebt = transaction.type === "debt" && (changes.amount !== undefined || changes.debtId !== undefined);
  if (movesDebt && (await isOverpaid(userId, idOf(transaction.debtId)))) {
    transaction.set(Object.fromEntries(Object.keys(changes).map((field) => [field, before[field]])));
    await transaction.save();
    throw OPENING_KINDS.includes(transaction.debtKind) ? belowPaid() : paymentTooMuch();
  }
  await notifyBudgetThresholds(userId, transaction);
  // populate again: the category, the wallet or the debt may have changed
  await transaction.populate(RELATIONS);
  const [updated] = await withDefaultWallet(userId, [transaction]);
  return updated;
}

// Deleting a savings line takes its contribution back from the goal, with the same rules as on the Savings page
// (goalService.removeContribution). The opening of a debt goes together with its debt, and only when its payments go too.
export async function deleteTransaction(userId, id, language) {
  const transaction = await findOwned(userId, id);
  if (transaction.goalId) {
    await removeContribution(userId, idOf(transaction.goalId), transaction._id, language);
    return { _id: transaction._id };
  }
  const debtIds = await debtsClosedBy(userId, transaction.type === "debt" ? [transaction] : []);
  await transaction.deleteOne();
  await deleteDebtsById(userId, debtIds);
  return { _id: transaction._id };
}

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
async function assertAllOwned(userId, ids) {
  const owned = await Transaction.countDocuments({ _id: { $in: ids }, userId });
  if (owned !== ids.length) throw httpError(404, "Transaction not found", "TRANSACTION_NOT_FOUND");
}

// Deletes the listed transactions of the user. Returns how many were deleted.
// A savings line is taken back one at a time (each one checks its goal), so a selection with one is refused (409) and
// nothing changes. The opening of a debt goes with its debt, when every payment of that debt is in the selection too.
export async function bulkDeleteTransactions(userId, ids) {
  await assertAllOwned(userId, ids);
  const transactions = await Transaction.find({ _id: { $in: ids }, userId }).select("type debtKind debtId goalId");
  if (transactions.some((t) => t.goalId)) {
    throw httpError(409, "The selection has savings lines: they are deleted one at a time", "SAVINGS_IN_SELECTION");
  }
  const debtIds = await debtsClosedBy(userId, transactions.filter((t) => t.type === "debt"));
  const result = await Transaction.deleteMany({ _id: { $in: ids }, userId });
  await deleteDebtsById(userId, debtIds);
  return { deleted: result.deletedCount };
}

// Moves the listed transactions of the user to another category of the user and copies the category's type to them.
// Returns how many transactions really changed: one that already has the category is left alone (and not counted),
// which also keeps its updatedAt. Only usual income and expense transactions move, to an income or expense category:
// a debt transaction or a savings line keeps its category (409, nothing changes).
export async function bulkChangeCategory(userId, ids, categoryId) {
  const category = await findOwnedCategory(userId, categoryId);
  if (category.type !== "income" && category.type !== "expense") throw notAllowed();
  await assertAllOwned(userId, ids);
  const locked = await Transaction.exists({ _id: { $in: ids }, userId, $or: [{ type: "debt" }, { goalId: { $exists: true } }] });
  if (locked) throw httpError(409, "Debt transactions and savings lines keep their category", "LOCKED_IN_SELECTION");

  const result = await Transaction.updateMany(
    { _id: { $in: ids }, userId, categoryId: { $ne: category._id } },
    { $set: { categoryId: category._id, type: category.type } }
  );
  return { updated: result.modifiedCount };
}
