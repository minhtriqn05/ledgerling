import mongoose from "mongoose";
import Transaction from "../models/Transaction.js";
import { currentMonth, monthDays, monthRange, shiftMonth, VIETNAM_TIMEZONE } from "../utils/month.js";
import { IS_SAVING_LINE, sumIf } from "../utils/transactionSums.js";
import { processDueRules } from "./recurringService.js";
import { walletTotals } from "./walletService.js";
import { debtTotals } from "./debtService.js";

// The chart shows the chosen month and the 5 months before it
const CHART_MONTHS = 6;

// Unlike find(), aggregate() does not cast types: the id from the token is a string and must
// become an ObjectId, otherwise $match finds nothing
const toObjectId = (id) => new mongoose.Types.ObjectId(id);

// Everything the dashboard needs for one month, computed by MongoDB with 3 aggregation pipelines.
// Only transactions in one currency are summed, so 10 USD is never added as 10 VND.
// The expense of a month is what was really spent plus the money set aside for savings goals (savingExpense, a
// withdrawal lowers it). Debt transactions are neither income nor expense, so they are in none of these numbers.
// accounts is the money now, whatever the month: the three numbers of all the wallets together (balance, saved,
// available) and what is still to pay back (payable) or to collect (receivable) on the open debts.
// hasTransactions is false only for an account without a single transaction: totals of 0 do not say that (a debt that was
// borrowed and paid back, or money set aside and taken back, adds up to 0).
// The recurring transactions that are due are created first, so the numbers include them.
export async function getSummary(userId, { month = currentMonth(), currency = "VND" }) {
  await processDueRules(userId);
  const owner = toObjectId(userId);
  const { from, to } = monthRange(month);
  const firstMonth = shiftMonth(month, -(CHART_MONTHS - 1));
  const chartFrom = monthRange(firstMonth).from;
  const inMonth = { userId: owner, currency, date: { $gte: from, $lt: to } };

  const [totals, expenseByCategory, monthTotals, wallets, debts] = await Promise.all([
    // 1. Income, expense and its savings part of the month
    Transaction.aggregate([
      { $match: inMonth },
      {
        $group: {
          _id: null,
          income: sumIf({ $eq: ["$type", "income"] }),
          expense: sumIf({ $eq: ["$type", "expense"] }),
          saving: sumIf(IS_SAVING_LINE),
        },
      },
    ]),

    // 2. Expense of the month per category, with the category's name and color (a category whose month adds up to 0
    // or less, like savings taken back, is left out: the donut cannot draw it)
    Transaction.aggregate([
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
    ]),

    // 3. Income and expense per month for the chart. $dateToString reads each date in Vietnam
    // time, so 00:30 on the 1st (still the day before in UTC) counts in the right month.
    Transaction.aggregate([
      { $match: { userId: owner, currency, date: { $gte: chartFrom, $lt: to } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$date", timezone: VIETNAM_TIMEZONE } },
          income: sumIf({ $eq: ["$type", "income"] }),
          expense: sumIf({ $eq: ["$type", "expense"] }),
          saving: sumIf(IS_SAVING_LINE),
        },
      },
    ]),

    walletTotals(userId),
    debtTotals(userId),
  ]);

  const { income: totalIncome = 0, expense: totalExpense = 0, saving: savingExpense = 0 } = totals[0] ?? {};

  // A month without transactions has no group, so it gets 0.
  // The chart always gets 6 points, oldest first.
  const byMonth = Array.from({ length: CHART_MONTHS }, (_, i) => {
    const label = shiftMonth(firstMonth, i);
    const found = monthTotals.find((m) => m._id === label);
    return { month: label, income: found?.income ?? 0, expense: found?.expense ?? 0, saving: found?.saving ?? 0 };
  });

  return {
    month,
    currency,
    totalIncome,
    totalExpense,
    actualExpense: totalExpense - savingExpense,
    savingExpense,
    balance: totalIncome - totalExpense,
    expenseByCategory,
    byMonth,
    accounts: { ...wallets, payable: debts.payable, receivable: debts.receivable },
    // A month of the chart with a transaction of any kind has a group, so most accounts need no other query
    hasTransactions: monthTotals.length > 0 || Boolean(await Transaction.exists({ userId })),
  };
}

// The expense of every day of a month, for the daily chart of the dashboard: { date, actual, saving } per day, the
// 1st first. actual is what was really spent; saving is the money set aside for goals that day (negative when more was
// taken back than set aside). A day without expenses is there too, with 0.
export async function getDaily(userId, { month = currentMonth(), currency = "VND" }) {
  await processDueRules(userId);
  const { from, to } = monthRange(month);
  const rows = await Transaction.aggregate([
    { $match: { userId: toObjectId(userId), currency, type: "expense", date: { $gte: from, $lt: to } } },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$date", timezone: VIETNAM_TIMEZONE } },
        actual: sumIf({ $not: [IS_SAVING_LINE] }),
        saving: sumIf(IS_SAVING_LINE),
      },
    },
  ]);
  const byDay = new Map(rows.map((row) => [row._id, row]));
  const days = monthDays(month).map((date) => ({
    date,
    actual: byDay.get(date)?.actual ?? 0,
    saving: byDay.get(date)?.saving ?? 0,
  }));
  return { month, currency, days };
}
