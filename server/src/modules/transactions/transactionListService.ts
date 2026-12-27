import type { z } from "zod";
import { cardsOf, withCards } from "../../core/cards.ts";
import { writeCsv } from "../../core/csv.ts";
import { together } from "../../core/db/change.ts";
import { findPage } from "../../core/db/paging.ts";
import { escapeRegex } from "../../core/regex.ts";
import { VND } from "../../core/money/currency.ts";
import { currentMonth, dayStart, formatVietnamDateTime, monthRange, nextDayStart, vietnamDay } from "../../core/time/month.ts";
import Category from "../categories/Category.ts";
import { findOwnedCategory } from "../categories/categoryService.ts";
import type { Books } from "../ledger/books.ts";
import { linesOfTransaction, movementOf } from "../ledger/lines.ts";
import { processDueRules } from "../recurring/dueRules.ts";
import { getMonthTotals } from "../reports/statsService.ts";
import { findOwnedWallet } from "../wallets/walletService.ts";
import Transaction from "./Transaction.ts";
import type { TransactionFilters, whichTransactions } from "./transactionSchema.ts";
import { RELATIONS, withDefaultWallet } from "./transactionService.ts";

// The list of the transactions and its CSV export, with the same filters and sorts

// _id comes last so two transactions with the same date or amount always keep the same order and never jump between pages
const SORTS = {
  "-date": { date: -1, createdAt: -1, _id: -1 },
  date: { date: 1, createdAt: 1, _id: 1 },
  "-amount": { amount: -1, date: -1, _id: -1 },
  amount: { amount: 1, date: -1, _id: -1 },
} as const;

type Period = Pick<TransactionFilters, "month" | "from" | "to">;

// from and to (whole days, Vietnam time) replace the month; with none of them, it is the current month
function dateFilter({ month, from, to }: Period) {
  if (from || to) return { ...(from && { $gte: dayStart(from) }), ...(to && { $lt: nextDayStart(to) }) };
  const range = monthRange(month ?? currentMonth());
  return { $gte: range.from, $lt: range.to };
}

// A wallet or a category of another user is a 404. The default wallet also has the transactions without a walletId ($in
// with null finds them).
async function filterFor(userId: string, { type, categoryId, walletId, q, tag, ...period }: Omit<TransactionFilters, "sort">) {
  const wallet = walletId ? await findOwnedWallet(userId, walletId) : null;
  const category = categoryId ? await findOwnedCategory(userId, categoryId) : null;
  return {
    userId,
    date: dateFilter(period),
    ...(wallet && { walletId: wallet.isDefault ? { $in: [wallet._id, null] } : wallet._id }),
    ...(type && { type }),
    ...(category && { categoryId: category._id }),
    ...(tag && { tags: tag }),
    ...(q && { note: { $regex: escapeRegex(q), $options: "i" } }),
  };
}

type Filter = Awaited<ReturnType<typeof filterFor>>;

// What came in minus what went out on each day of a page, in VND, newest day first. A day can go on over the next page, so
// it is added up from everything the filters find on it and not from the rows of the page.
async function netPerDay(filter: Filter, items: { date: Date }[]) {
  const days = [...new Set(items.map(({ date }) => vietnamDay(date)))].sort().reverse();
  if (days.length === 0) return [];
  // The page has these days, so they are within the period of the filters
  const date = { $gte: dayStart(days.at(-1)!), $lt: nextDayStart(days[0]!) };
  const found = await Transaction.find({ ...filter, date }).select("type debtKind goalId categoryId amount currency date").lean();

  const net = new Map(days.map((day) => [day, 0]));
  for (const line of found.flatMap(linesOfTransaction)) {
    if (line.currency === VND && net.has(line.day)) net.set(line.day, net.get(line.day)! + movementOf(line));
  }
  return [...net].map(([day, amount]) => ({ day, net: amount }));
}

// The recurring transactions that are due are created first, so they are in the list. meta.totals: the income and the
// expense of the whole month, whatever the other filters are, only when the query asks for them;
// meta.days: the same for the sum of each day.
export async function listTransactions(userId: string, { totals, days, page, limit, after, sort, ...filters }: z.output<typeof whichTransactions>) {
  await processDueRules(userId);
  const filter = await filterFor(userId, filters);
  const [{ items, meta }, monthTotals] = await together(
    () => findPage(Transaction.find(filter).sort(SORTS[sort]).populate(RELATIONS), { page, limit, after }),
    () => (totals ? getMonthTotals(userId, { month: filters.month }) : undefined)
  );
  return {
    items: await withDefaultWallet(userId, items),
    meta: { ...meta, ...(monthTotals && { totals: monthTotals }), ...(days && { days: await netPerDay(filter, items) }) },
  };
}

// The dashboard shows this many of the newest transactions of its month
const NEWEST = 5;

// The first lines of the list of a month. The names of their categories, wallets, debts and goals come out of the books of
// the dashboard, which are open anyway, instead of a question for each.
export async function newestTransactions(userId: string, month: string, books: Books) {
  const [transactions, category, wallets, debt, goal] = await together(
    () => Transaction.find({ userId, date: dateFilter({ month }) }).sort(SORTS["-date"]).limit(NEWEST),
    books.categories,
    books.wallets,
    books.debts,
    books.goals
  );
  const lists = { category, wallet: wallets, debt, goal };
  const cards = Object.fromEntries(
    RELATIONS.map(({ path, select }) => {
      const name = path.replace(/Id$/, "") as keyof typeof lists;
      return [name, cardsOf(lists[name], select)];
    })
  );
  // A transaction saved before wallets existed names none: it is in the default wallet
  const defaultId = wallets.find(({ isDefault }) => isDefault)!._id;
  return transactions.map((transaction) => withCards({ wallet: defaultId, ...transaction.toJSON() }, cards));
}

// A file longer than this is cut off (the first rows of the chosen sort are kept)
const EXPORT_MAX_ROWS = 100_000;
const CSV_HEADER = ["Date", "Type", "Category", "Amount", "Currency", "Note", "Tags"];

// "ledgerling-2026-10.csv" for a month, "ledgerling-2026-10-01_2026-10-31.csv" for a range of days
const nameOf = ({ month, from, to }: Period) =>
  `ledgerling-${from || to ? `${from ?? "start"}_${to ?? "end"}` : (month ?? currentMonth())}.csv`;

export async function exportTransactions(userId: string, { sort, ...filters }: TransactionFilters) {
  const filter = await filterFor(userId, filters);
  const categories = await Category.find({ userId }).select("name").lean();
  const nameOfCategory = new Map(categories.map(({ _id, name }) => [String(_id), name]));

  async function* rows() {
    for await (const { date, type, categoryId, amount, currency, note, tags } of Transaction.find(filter).sort(SORTS[sort]).limit(EXPORT_MAX_ROWS).lean().cursor()) {
      const category = nameOfCategory.get(String(categoryId)) ?? "";
      // A transaction saved before tags existed has none
      yield [formatVietnamDateTime(date), type, category, amount, currency, note, (tags ?? []).join(";")];
    }
  }
  return { filename: nameOf(filters), content: writeCsv(CSV_HEADER, rows()) };
}
