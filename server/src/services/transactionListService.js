import Transaction from "../models/Transaction.js";
import { cardsOf, withCards } from "../utils/cards.js";
import { buildCsv } from "../utils/csv.js";
import { currentMonth, dayStart, formatVietnamDateTime, monthRange, nextDayStart } from "../utils/month.js";
import { findPage } from "../utils/paging.js";
import { escapeRegex } from "../utils/regex.js";
import { findOwnedCategory } from "./categoryService.js";
import { processDueRules } from "./recurringService.js";
import { getMonthTotals } from "./statsService.js";
import { RELATIONS, withDefaultWallet } from "./transactionService.js";
import { findOwnedWallet } from "./walletService.js";

// The list of the transactions and its CSV export, with the same filters and sorts.
// query = req.listQuery, already checked and with defaults (see validateListTransactions).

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

// userId always comes from the token. A wallet or a category of another user is a 404. The default wallet also has the
// transactions without a walletId ($in with null finds them).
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

// The recurring transactions that are due are created first, so they are in the list. meta.totals: the income and the
// expense of the whole month, whatever the other filters are, only when the query asks for them.
export async function listTransactions(userId, { totals, ...query }) {
  await processDueRules(userId);
  const filter = await buildFilter(userId, query);
  const [{ items, meta }, monthTotals] = await Promise.all([
    findPage(Transaction.find(filter).sort(SORTS[query.sort]).populate(RELATIONS), query),
    totals && getMonthTotals(userId, query),
  ]);
  return { items: await withDefaultWallet(userId, items), meta: monthTotals ? { ...meta, totals: monthTotals } : meta };
}

// The dashboard shows this many of the newest transactions of its month
const NEWEST = 5;

// The first lines of the list of a month. The names of their categories, wallets, debts and goals come out of the books of
// the dashboard, which are open anyway, instead of a question for each.
export async function newestTransactions(userId, month, books) {
  const [transactions, categoryId, walletId, debtId, goalId, defaultWallet] = await Promise.all([
    Transaction.find({ userId, date: dateFilter({ month }) }).sort(SORTS["-date"]).limit(NEWEST),
    books.categories(),
    books.wallets(),
    books.debts(),
    books.goals(),
    books.defaultWallet(),
  ]);
  const lists = { categoryId, walletId, debtId, goalId };
  const cards = Object.fromEntries(RELATIONS.map(({ path, select }) => [path.replace(/Id$/, ""), cardsOf(lists[path], select)]));
  // A transaction saved before wallets existed names none: it is in the default wallet
  return transactions.map((transaction) => withCards({ wallet: defaultWallet._id, ...transaction.toJSON() }, cards));
}

// A file bigger than this is cut off (the newest / first rows of the chosen sort are kept)
const EXPORT_MAX_ROWS = 5000;
const CSV_HEADER = ["Date", "Type", "Category", "Amount", "Currency", "Note", "Tags"];

// No paging. Returns { filename, csv }.
export async function exportTransactions(userId, query) {
  const transactions = await Transaction.find(await buildFilter(userId, query))
    .sort(SORTS[query.sort])
    .limit(EXPORT_MAX_ROWS)
    .populate("categoryId", "name")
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
