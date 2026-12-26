import Transaction from "../models/Transaction.js";
import { EXPENSE, INCOME, SAVING, dayOf, fillGaps, monthOf, toObjectId } from "../utils/aggregation.js";
import { VND } from "../utils/currency.js";
import { currentMonth, monthDays, monthRange, monthsFrom, shiftMonth } from "../utils/month.js";
import { debtTotals } from "./debtService.js";
import { processDueRules } from "./recurringService.js";
import { walletTotals } from "./walletService.js";

// The chart shows the chosen month and the 5 months before it
const CHART_MONTHS = 6;
const NOTHING = { income: 0, expense: 0, saving: 0 };

// Expense of the month per category, with the category's name and color, the biggest first. A category whose month adds up
// to 0 or less, like savings taken back, is left out: the donut cannot draw it.
const expensePerCategory = (inMonth) => [
  { $match: { ...inMonth, type: "expense" } },
  { $group: { _id: "$categoryId", total: { $sum: "$amount" } } },
  { $match: { total: { $gt: 0 } } },
  // "categories" is the MongoDB collection of the Category model
  { $lookup: { from: "categories", localField: "_id", foreignField: "_id", as: "category" } },
  { $unwind: "$category" },
  {
    $project: {
      _id: 0,
      categoryId: "$_id",
      name: "$category.name",
      color: "$category.color",
      icon: "$category.icon",
      type: "$category.type",
      total: 1,
    },
  },
  { $sort: { total: -1, name: 1 } },
];

// Everything the dashboard needs for one month, computed by MongoDB.
// Only transactions in one currency are summed, so 10 USD is never added as 10 VND.
// The expense of a month is what was really spent plus the money set aside for savings goals (savingExpense, a
// withdrawal lowers it). Debt transactions are neither income nor expense, so they are in none of these numbers.
// accounts is the money now, whatever the month: the three numbers of all the wallets together (balance, saved,
// available) and what is still to pay back (payable) or to collect (receivable) on the open debts.
// hasTransactions is false only for an account without a single transaction: totals of 0 do not say that (a debt that was
// borrowed and paid back, or money set aside and taken back, adds up to 0).
// The recurring transactions that are due are created first, so the numbers include them.
export async function getSummary(userId, { month = currentMonth(), currency = VND }) {
  await processDueRules(userId);
  const owner = toObjectId(userId);
  const { from, to } = monthRange(month);
  const firstMonth = shiftMonth(month, 1 - CHART_MONTHS);

  const [monthRows, expenseByCategory, wallets, debts] = await Promise.all([
    Transaction.aggregate([
      { $match: { userId: owner, currency, date: { $gte: monthRange(firstMonth).from, $lt: to } } },
      { $group: { _id: monthOf("$date"), income: INCOME, expense: EXPENSE, saving: SAVING } },
    ]),
    Transaction.aggregate(expensePerCategory({ userId: owner, currency, date: { $gte: from, $lt: to } })),
    walletTotals(userId),
    debtTotals(userId),
  ]);

  // Always 6 points, oldest first; the last one is the chosen month
  const byMonth = fillGaps("month", monthsFrom(firstMonth, CHART_MONTHS), monthRows, NOTHING);
  const { income, expense, saving } = byMonth.at(-1);
  return {
    month,
    currency,
    totalIncome: income,
    totalExpense: expense,
    actualExpense: expense - saving,
    savingExpense: saving,
    balance: income - expense,
    expenseByCategory,
    byMonth,
    accounts: { ...wallets, ...debts },
    // A month of the chart with a transaction of any kind has a row, so most accounts need no other query
    hasTransactions: monthRows.length > 0 || Boolean(await Transaction.exists({ userId })),
  };
}

// The expense of every day of a month, for the daily chart of the dashboard: { date, actual, saving } per day, the
// 1st first. actual is what was really spent; saving is the money set aside for goals that day (negative when more was
// taken back than set aside). A day without expenses is there too, with 0.
export async function getDaily(userId, { month = currentMonth(), currency = VND }) {
  await processDueRules(userId);
  const { from, to } = monthRange(month);
  const rows = await Transaction.aggregate([
    { $match: { userId: toObjectId(userId), currency, type: "expense", date: { $gte: from, $lt: to } } },
    { $group: { _id: dayOf("$date"), expense: EXPENSE, saving: SAVING } },
  ]);
  const days = fillGaps("date", monthDays(month), rows, { expense: 0, saving: 0 });
  return { month, currency, days: days.map(({ date, expense, saving }) => ({ date, actual: expense - saving, saving })) };
}
