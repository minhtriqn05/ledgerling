import Category from "../models/Category.js";
import Transaction from "../models/Transaction.js";
import { EXPENSE, INCOME, SAVING, dayOf, fillGaps, monthOf, toObjectId } from "../utils/aggregation.js";
import { VND } from "../utils/currency.js";
import {
  currentMonth,
  currentYear,
  monthDays,
  monthProgress,
  monthRange,
  monthsFrom,
  shiftMonth,
  yearRange,
} from "../utils/month.js";
import { processDueRules } from "./recurringService.js";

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

// The numbers of a list of rows { income, expense }, with what is left
const withBalance = ({ income, expense }) => ({ income, expense, balance: income - expense });

const CATEGORY_FIELDS = "name color icon";

// The rows of the monthly report: 5 queries that run at the same time
function loadRows(owner, { month, previousMonth, currency }) {
  const { from, to } = monthRange(month);
  const inMonth = { userId: owner, currency, date: { $gte: from, $lt: to } };
  // The two months are next to each other, so one range covers both
  const inBoth = { userId: owner, currency, date: { $gte: monthRange(previousMonth).from, $lt: to } };

  return Promise.all([
    // 1. Income and expense of this month and last month
    Transaction.aggregate([
      { $match: inBoth },
      { $group: { _id: monthOf("$date"), income: INCOME, expense: EXPENSE } },
    ]),

    // 2. Expense per category in both months (for the share, and the change from last month)
    Transaction.aggregate([
      { $match: { ...inBoth, type: "expense" } },
      { $group: { _id: { categoryId: "$categoryId", month: monthOf("$date") }, total: { $sum: "$amount" } } },
    ]),

    // 3. Expense per day of this month and its savings part
    Transaction.aggregate([
      { $match: { ...inMonth, type: "expense" } },
      { $group: { _id: dayOf("$date"), total: { $sum: "$amount" }, saving: SAVING } },
    ]),

    // 4. Expense per tag: a transaction with 2 tags counts in both. $unwind makes one row per tag.
    Transaction.aggregate([
      { $match: { ...inMonth, type: "expense", tags: { $exists: true, $ne: [] } } },
      { $unwind: "$tags" },
      { $group: { _id: "$tags", total: { $sum: "$amount" }, count: { $sum: 1 } } },
      { $sort: { total: -1, _id: 1 } },
      { $limit: TOP_LIMIT },
    ]),

    // 5. The single biggest expense of the month (the latest one when two are equal). Money set aside for a savings
    // goal counts in the expenses, but it was not spent, so a savings line is never "the largest expense".
    Transaction.findOne({ ...inMonth, type: "expense", goalId: { $exists: false } })
      .sort({ amount: -1, date: -1 })
      .populate("categoryId", CATEGORY_FIELDS)
      .lean(),
  ]);
}

// One entry per expense category of the two months, with this month's and last month's total, the biggest first
async function categoryTotals(owner, rows, month) {
  const byCategory = new Map();
  for (const { _id, total } of rows) {
    const id = String(_id.categoryId);
    const entry = byCategory.get(id) ?? { categoryId: _id.categoryId, total: 0, previousTotal: 0 };
    entry[_id.month === month ? "total" : "previousTotal"] = total;
    byCategory.set(id, entry);
  }
  const entries = [...byCategory.values()];
  const categories = await Category.find({ _id: { $in: entries.map((entry) => entry.categoryId) }, userId: owner })
    .select(`${CATEGORY_FIELDS} type`)
    .lean();
  const categoryOf = new Map(categories.map((category) => [String(category._id), category]));
  // What the shares are part of: the categories with an expense. Savings taken back make their category negative and the
  // total expense smaller, so shares of the total could go far above 100%.
  const spent = entries.reduce((sum, entry) => sum + Math.max(0, entry.total), 0);

  return entries
    .filter((entry) => categoryOf.has(String(entry.categoryId)))
    .map(({ categoryId, total, previousTotal }) => {
      const { name, color, icon, type } = categoryOf.get(String(categoryId));
      return {
        categoryId,
        name,
        color,
        // A category saved before icons existed has none
        icon: icon ?? null,
        // "saving" for the category of the money set aside for goals, which has the name of the app in the client
        type,
        total,
        percent: spent > 0 ? round1((Math.max(0, total) / spent) * 100) : 0,
        previousTotal,
        changePercent: changePercent(total, previousTotal),
      };
    })
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "en"));
}

// How many of the first `completedDays` days had no expense. Today may still get one, so only finished days count. A day
// whose only line took savings back (a total below 0) is one too.
function countNoSpendDays(dailyExpense, completedDays) {
  const isNoSpend = ({ total, saving }) => total - saving <= 0 && saving <= 0;
  return dailyExpense.slice(0, completedDays).filter(isNoSpend).length;
}

const toLargestExpense = ({ _id, amount, note, date, categoryId: category }) => ({
  _id,
  amount,
  note,
  date,
  category: { _id: category._id, name: category.name, color: category.color, icon: category.icon ?? null },
});

// Everything the Monthly report needs.
// Returns { report, categories, saving }: `report` is what the API sends (top 5 only). The two others are only used by
// the insights: `categories` lists EVERY expense category of the two months but the savings one (setting more money aside
// is never a warning), and `saving` is the part of the month's expense that was set aside for savings goals, not spent.
// Debt transactions are neither income nor expense, so no total here counts them; savings lines are expenses.
// Only transactions in one currency are summed, so 10 USD is never added as 10 VND.
// `today` is a "YYYY-MM-DD" in Vietnam time; it only decides how many days of the month have passed.
export async function loadMonthlyReport(userId, { month, currency, today }) {
  const owner = toObjectId(userId);
  const previousMonth = shiftMonth(month, -1);
  const [monthRows, categoryRows, dayRows, tagRows, largest] = await loadRows(owner, { month, previousMonth, currency });

  const [previousTotals, totals] = fillGaps("month", [previousMonth, month], monthRows, { income: 0, expense: 0 }).map(withBalance);
  const change = (field) => changePercent(totals[field], previousTotals[field]);
  const categories = await categoryTotals(owner, categoryRows, month);
  const dailyExpense = fillGaps("date", monthDays(month), dayRows, { total: 0, saving: 0 });
  const { elapsedDays, completedDays } = monthProgress(month, today);

  const report = {
    month,
    currency,
    totals,
    previousMonth,
    previousTotals,
    changes: { income: change("income"), expense: change("expense"), balance: change("balance") },
    topCategories: categories.filter((c) => c.total > 0).slice(0, TOP_LIMIT),
    dailyExpense,
    // Below 0 when more savings were taken back than was spent: nothing was spent per day then
    averagePerDay: elapsedDays > 0 ? Math.round(Math.max(0, totals.expense) / elapsedDays) : 0,
    noSpendDays: countNoSpendDays(dailyExpense, completedDays),
    largestExpense: largest && toLargestExpense(largest),
    topTags: tagRows.map(({ _id: tag, total, count }) => ({ tag, total, count })),
  };
  return {
    report,
    categories: categories.filter((c) => c.type !== "saving"),
    saving: dailyExpense.reduce((sum, day) => sum + day.saving, 0),
  };
}

// GET /reports/monthly. Like every report, it first creates the recurring transactions that are due, so the numbers include them.
export async function getMonthlyReport(userId, { month = currentMonth(), currency = VND }) {
  await processDueRules(userId);
  const { report } = await loadMonthlyReport(userId, { month, currency });
  return report;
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
