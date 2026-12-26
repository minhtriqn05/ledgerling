import mongoose from "mongoose";
import Category from "../models/Category.js";
import Transaction from "../models/Transaction.js";
import { processDueRules } from "./recurringService.js";
import {
  VIETNAM_TIMEZONE,
  currentMonth,
  currentYear,
  monthDays,
  monthProgress,
  monthRange,
  shiftMonth,
  yearRange,
} from "../utils/month.js";
import { IS_SAVING_LINE, sumIf } from "../utils/transactionSums.js";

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

// aggregate() does not cast types like find(): the id from the token is a string and must become an ObjectId
const toObjectId = (id) => new mongoose.Types.ObjectId(id);

// "2026-10" for a date, read in Vietnam time (so 23:30 on the 31st stays in October)
const monthOf = { $dateToString: { format: "%Y-%m", date: "$date", timezone: VIETNAM_TIMEZONE } };
const dayOf = { $dateToString: { format: "%Y-%m-%d", date: "$date", timezone: VIETNAM_TIMEZONE } };

function totalsOf(rows, month) {
  const sum = (type) => rows.find((r) => r._id.month === month && r._id.type === type)?.total ?? 0;
  const income = sum("income");
  const expense = sum("expense");
  return { income, expense, balance: income - expense };
}

// Everything the Monthly report needs, computed by MongoDB with 5 queries that run at the same time.
// Returns { report, categories, saving }: `report` is what the API sends (top 5 only). The two others are only used by
// the insights: `categories` lists EVERY expense category of the two months but the savings one, and `saving` is the part
// of the month's expense that was set aside for savings goals, not really spent.
// Debt transactions are neither income nor expense, so no total here counts them; savings lines are expenses.
// Only transactions in one currency are summed, so 10 USD is never added as 10 VND.
// `today` is a "YYYY-MM-DD" in Vietnam time; it only decides how many days of the month have passed.
export async function loadMonthlyReport(userId, { month, currency, today }) {
  const owner = toObjectId(userId);
  const previousMonth = shiftMonth(month, -1);
  const { from, to } = monthRange(month);
  const inMonth = { userId: owner, currency, date: { $gte: from, $lt: to } };
  // The two months are next to each other, so one range covers both
  const inBoth = { userId: owner, currency, date: { $gte: monthRange(previousMonth).from, $lt: to } };

  const [totalRows, categoryRows, dayRows, tagRows, largest] = await Promise.all([
    // 1. Income and expense of this month and last month
    Transaction.aggregate([
      { $match: inBoth },
      { $group: { _id: { month: monthOf, type: "$type" }, total: { $sum: "$amount" } } },
    ]),

    // 2. Expense per category in both months (for the share, and the change from last month)
    Transaction.aggregate([
      { $match: { ...inBoth, type: "expense" } },
      { $group: { _id: { categoryId: "$categoryId", month: monthOf }, total: { $sum: "$amount" } } },
    ]),

    // 3. Expense per day of this month and its savings part (days without expenses have no row: they are added below)
    Transaction.aggregate([
      { $match: { ...inMonth, type: "expense" } },
      { $group: { _id: dayOf, total: { $sum: "$amount" }, saving: sumIf(IS_SAVING_LINE) } },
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
      .populate("categoryId", "name color icon")
      .lean(),
  ]);

  const totals = totalsOf(totalRows, month);
  const previousTotals = totalsOf(totalRows, previousMonth);

  // --- categories: one entry per category, with this month's and last month's total ---
  const byCategory = new Map();
  for (const row of categoryRows) {
    const id = String(row._id.categoryId);
    const entry = byCategory.get(id) ?? { categoryId: row._id.categoryId, total: 0, previousTotal: 0 };
    if (row._id.month === month) entry.total = row.total;
    else entry.previousTotal = row.total;
    byCategory.set(id, entry);
  }
  const categoryDocs = await Category.find({ _id: { $in: [...byCategory.values()].map((c) => c.categoryId) }, userId: owner })
    .select("name color icon type")
    .lean();
  const docById = new Map(categoryDocs.map((c) => [String(c._id), c]));
  // What the shares are part of: the categories with an expense. Savings taken back make their category negative and the
  // total expense smaller, so shares of the total could go far above 100%.
  const spent = [...byCategory.values()].reduce((sum, c) => sum + Math.max(0, c.total), 0);

  const categories = [...byCategory.values()]
    .filter((c) => docById.has(String(c.categoryId)))
    .map((c) => {
      const doc = docById.get(String(c.categoryId));
      return {
        categoryId: c.categoryId,
        name: doc.name,
        color: doc.color,
        // A category saved before icons existed has none
        icon: doc.icon ?? null,
        // "saving" for the category of the money set aside for goals, which has the name of the app in the client
        type: doc.type,
        total: c.total,
        percent: spent > 0 ? round1((Math.max(0, c.total) / spent) * 100) : 0,
        previousTotal: c.previousTotal,
        changePercent: changePercent(c.total, c.previousTotal),
      };
    })
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "en"));

  const topCategories = categories.filter((c) => c.total > 0).slice(0, TOP_LIMIT);

  // --- days: every day of the month has an entry ---
  const rowOf = new Map(dayRows.map((r) => [r._id, r]));
  const dailyExpense = monthDays(month).map((date) => ({
    date,
    total: rowOf.get(date)?.total ?? 0,
    saving: rowOf.get(date)?.saving ?? 0,
  }));
  const { elapsedDays, completedDays } = monthProgress(month, today);
  // Today may still get an expense, so only finished days can be "no-spend" days. A day whose only line took savings back
  // (a total below 0) is one too.
  const spendingDays = new Set(dayRows.filter((r) => r.total - r.saving > 0 || r.saving > 0).map((r) => r._id));
  const noSpendDays = dailyExpense.slice(0, completedDays).filter((d) => !spendingDays.has(d.date)).length;
  // Below 0 when more savings were taken back than was spent: nothing was spent per day then
  const averagePerDay = elapsedDays > 0 ? Math.round(Math.max(0, totals.expense) / elapsedDays) : 0;

  const largestExpense = largest
    ? {
        _id: largest._id,
        amount: largest.amount,
        note: largest.note,
        date: largest.date,
        category: {
          _id: largest.categoryId._id,
          name: largest.categoryId.name,
          color: largest.categoryId.color,
          icon: largest.categoryId.icon ?? null,
        },
      }
    : null;

  const report = {
    month,
    currency,
    totals,
    previousMonth,
    previousTotals,
    changes: {
      income: changePercent(totals.income, previousTotals.income),
      expense: changePercent(totals.expense, previousTotals.expense),
      balance: changePercent(totals.balance, previousTotals.balance),
    },
    topCategories,
    dailyExpense,
    averagePerDay,
    noSpendDays,
    largestExpense,
    topTags: tagRows.map((t) => ({ tag: t._id, total: t.total, count: t.count })),
  };
  return {
    report,
    // Setting more money aside is never a warning, so the insights skip the savings category
    categories: categories.filter((c) => c.type !== "saving"),
    saving: dayRows.reduce((sum, r) => sum + r.saving, 0),
  };
}

// GET /reports/monthly. Like every report, it first creates the recurring transactions that are due, so the numbers include them.
export async function getMonthlyReport(userId, { month = currentMonth(), currency = "VND" }) {
  await processDueRules(userId);
  const { report } = await loadMonthlyReport(userId, { month, currency });
  return report;
}

// Income and expense of the 12 months of a year, the year's totals and the month with the most spending
export async function getYearlyReport(userId, { year = currentYear(), currency = "VND" }) {
  await processDueRules(userId);
  const { from, to } = yearRange(year);
  const rows = await Transaction.aggregate([
    { $match: { userId: toObjectId(userId), currency, date: { $gte: from, $lt: to } } },
    {
      $group: {
        _id: monthOf,
        income: { $sum: { $cond: [{ $eq: ["$type", "income"] }, "$amount", 0] } },
        expense: { $sum: { $cond: [{ $eq: ["$type", "expense"] }, "$amount", 0] } },
      },
    },
  ]);

  // A month without transactions has no row, so it gets 0. Always 12 entries, January first.
  const months = Array.from({ length: 12 }, (_, i) => {
    const label = `${year}-${String(i + 1).padStart(2, "0")}`;
    const found = rows.find((r) => r._id === label);
    const income = found?.income ?? 0;
    const expense = found?.expense ?? 0;
    return { month: label, income, expense, balance: income - expense };
  });

  const income = months.reduce((sum, m) => sum + m.income, 0);
  const expense = months.reduce((sum, m) => sum + m.expense, 0);
  // The first month wins a tie; null when the whole year has no expenses
  const biggest = months.reduce((best, m) => (m.expense > best.expense ? m : best), months[0]);

  return {
    year: Number(year),
    currency,
    months,
    totals: { income, expense, balance: income - expense },
    topExpenseMonth: biggest.expense > 0 ? { month: biggest.month, expense: biggest.expense } : null,
  };
}
