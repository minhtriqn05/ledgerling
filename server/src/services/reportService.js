import Transaction from "../models/Transaction.js";
import { EXPENSE, INCOME, fillGaps, inMonths, monthOf, toObjectId } from "../utils/aggregation.js";
import { cardsOf } from "../utils/cards.js";
import { VND } from "../utils/currency.js";
import { comparedRange, currentMonth, currentYear, monthProgress, monthsFrom, shiftMonth, yearRange } from "../utils/month.js";
import { openBooksOfToday, processDueRules } from "./recurringService.js";

// The report lists the 5 biggest categories and tags
const TOP_LIMIT = 5;

const round1 = (number) => Math.round(number * 10) / 10;

// How much `current` changed from `previous`, in percent with 1 decimal (+12.5 or -8).
// null when there is nothing to compare with (previous is 0). The sign is relative to the size of
// `previous`, so a balance that goes from -100 to -50 is +50 (better), not -50.
export function changePercent(current, previous) {
  if (!previous) return null;
  return round1(((current - previous) / Math.abs(previous)) * 100);
}

// The numbers of a row { income, expense }, with what is left
const withBalance = ({ income = 0, expense = 0 }) => ({ income, expense, balance: income - expense });

// The totals of the days before that a month is compared with
async function loadPreviousTotals(owner, month, currency) {
  const { from, to } = comparedRange(month);
  const [row = {}] = await Transaction.aggregate([
    { $match: { userId: owner, currency, date: { $gte: from, $lt: to } } },
    { $group: { _id: null, income: INCOME, expense: EXPENSE } },
  ]);
  return withBalance(row);
}

// Expense per tag: a transaction with 2 tags counts in both. $unwind makes one row per tag.
const loadTopTags = (inMonth) =>
  Transaction.aggregate([
    { $match: { ...inMonth, type: "expense", tags: { $exists: true, $ne: [] } } },
    { $unwind: "$tags" },
    { $group: { _id: "$tags", total: { $sum: "$amount" }, count: { $sum: 1 } } },
    { $sort: { total: -1, _id: 1 } },
    { $limit: TOP_LIMIT },
    { $project: { _id: 0, tag: "$_id", total: 1, count: 1 } },
  ]);

// The single biggest expense of the month (the latest one when two are equal). Money set aside for a savings goal counts in
// the expenses, but it was not spent, so a savings line is never "the largest expense".
const findLargest = (inMonth) =>
  Transaction.findOne({ ...inMonth, type: "expense", goalId: { $exists: false } }).sort({ amount: -1, date: -1 });

// The expense categories with their share of this month and their change from the days before it is compared with
function withShares(spending) {
  // What the shares are part of: the categories with an expense. Savings taken back make their category negative and the
  // total expense smaller, so shares of the total could go far above 100%.
  const spent = spending.reduce((sum, { total }) => sum + Math.max(0, total), 0);
  return spending.map(({ category: { _id, name, color, icon, type }, total, previousTotal }) => ({
    categoryId: _id,
    name,
    color,
    icon,
    // "saving" for the category of the money set aside for goals, which has the name of the app in the client
    type,
    total,
    percent: spent > 0 ? round1((Math.max(0, total) / spent) * 100) : 0,
    previousTotal,
    changePercent: changePercent(total, previousTotal),
  }));
}

// How many of the first `completedDays` days had no expense. Today may still get one, so only finished days count. A day
// whose only line took savings back (a total below 0) is one too.
function countNoSpendDays(dailyExpense, completedDays) {
  const isNoSpend = ({ total, saving }) => total - saving <= 0 && saving <= 0;
  return dailyExpense.slice(0, completedDays).filter(isNoSpend).length;
}

const toLargestExpense = ({ _id, amount, note, date, categoryId }, categories) => ({
  _id,
  amount,
  note,
  date,
  category: cardsOf(categories, "name color icon")(categoryId),
});

// The month as the report and the insights see it.
// Returns { report, categories, saving }: `report` is what the API sends (top 5 only), without its tags and its comparison.
// The two others are for the insights: `categories` lists EVERY expense category of the two months but the savings one
// (setting more money aside is never a warning), and `saving` is the part of the month's expense that was set aside for
// goals, not spent.
// Debt transactions are neither income nor expense, so no total here counts them; savings lines are expenses.
// `today` is a "YYYY-MM-DD" in Vietnam time; it only decides how many days of the month have passed.
export async function loadMonth(userId, { month, currency, today }, books) {
  const [monthRows, spending, dailyExpense, largest, allCategories] = await Promise.all([
    books.monthRows(month, currency),
    books.spending(month, currency),
    books.days(month, currency),
    findLargest(inMonths(toObjectId(userId), month, month, currency)),
    books.categories(),
  ]);

  const totals = withBalance(monthRows.find((row) => row._id === month) ?? {});
  const categories = withShares(spending);
  const { elapsedDays, completedDays } = monthProgress(month, today);

  const report = {
    month,
    currency,
    totals,
    topCategories: categories.filter((c) => c.total > 0).slice(0, TOP_LIMIT),
    dailyExpense,
    // Below 0 when more savings were taken back than was spent: nothing was spent per day then
    averagePerDay: elapsedDays > 0 ? Math.round(Math.max(0, totals.expense) / elapsedDays) : 0,
    noSpendDays: countNoSpendDays(dailyExpense, completedDays),
    largestExpense: largest && toLargestExpense(largest, allCategories),
  };
  return {
    report,
    categories: categories.filter((c) => c.type !== "saving"),
    saving: dailyExpense.reduce((sum, day) => sum + day.saving, 0),
  };
}

// GET /reports/monthly. Like every report, it first creates the recurring transactions that are due, so the numbers include them.
export async function getMonthlyReport(userId, { month = currentMonth(), currency = VND }) {
  const books = await openBooksOfToday(userId);
  const owner = toObjectId(userId);
  const [{ report }, previousTotals, topTags] = await Promise.all([
    loadMonth(userId, { month, currency }, books),
    loadPreviousTotals(owner, month, currency),
    loadTopTags(inMonths(owner, month, month, currency)),
  ]);
  const change = (field) => changePercent(report.totals[field], previousTotals[field]);
  return {
    ...report,
    previousMonth: shiftMonth(month, -1),
    previousTotals,
    changes: { income: change("income"), expense: change("expense"), balance: change("balance") },
    topTags,
  };
}

// Income and expense of the 12 months of a year, the year's totals and the month with the most spending
export async function getYearlyReport(userId, { year = currentYear(), currency = VND }) {
  await processDueRules(userId);
  const { from, to } = yearRange(year);
  const rows = await Transaction.aggregate([
    { $match: { userId: toObjectId(userId), currency, date: { $gte: from, $lt: to } } },
    { $group: { _id: monthOf("$date"), income: INCOME, expense: EXPENSE } },
  ]);

  // Always 12 entries, January first
  const months = fillGaps("month", monthsFrom(`${year}-01`, 12), rows, { income: 0, expense: 0 }).map((entry) => ({
    month: entry.month,
    ...withBalance(entry),
  }));
  const sum = (field) => months.reduce((total, entry) => total + entry[field], 0);
  // The first month wins a tie; null when the whole year has no expenses
  const biggest = months.reduce((best, m) => (m.expense > best.expense ? m : best), months[0]);

  return {
    year: Number(year),
    currency,
    months,
    totals: withBalance({ income: sum("income"), expense: sum("expense") }),
    topExpenseMonth: biggest.expense > 0 ? { month: biggest.month, expense: biggest.expense } : null,
  };
}
