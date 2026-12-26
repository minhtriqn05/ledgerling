import Budget from "../models/Budget.js";
import Category from "../models/Category.js";
import Debt from "../models/Debt.js";
import Goal from "../models/Goal.js";
import Transaction from "../models/Transaction.js";
import Transfer from "../models/Transfer.js";
import Wallet from "../models/Wallet.js";
import {
  EXPENSE, FROM_RULES, INCOME, LARGEST_OTHER, SAVING, dayOf, fillGaps, inMonths, monthOf, sumIf, toObjectId,
} from "../utils/aggregation.js";
import { VND } from "../utils/currency.js";
import { MONEY_IN_KINDS, MONEY_OUT_KINDS } from "../utils/debtKinds.js";
import { comparedRange, monthDays, monthRange, shiftMonth } from "../utils/month.js";
import { ensureDefaultWallet } from "./defaultWallet.js";

// Wallets in use first, the default wallet at the top, then oldest first
const WALLET_ORDER = { archived: 1, isDefault: -1, createdAt: 1, _id: 1 };

// The transactions of a debt: its opening comes before its payments
export const OLDEST_FIRST = { date: 1, createdAt: 1, _id: 1 };

// How many months the chart of the dashboard shows, the chosen one included
export const TREND_MONTHS = 6;

// Every user has a default wallet; an account from before wallets existed gets it here
async function loadWallets(userId) {
  const wallets = await Wallet.find({ userId }).sort(WALLET_ORDER);
  if (wallets.some((wallet) => wallet.isDefault)) return wallets;
  await ensureDefaultWallet(userId);
  return Wallet.find({ userId }).sort(WALLET_ORDER);
}

// What the transactions bring into and take out of each wallet, by wallet id (null for a transaction from before wallets
// existed, which counts in the default wallet). A wallet holds VND, so only transactions in VND count.
const loadWalletRows = (owner) =>
  Transaction.aggregate([
    { $match: { userId: owner, currency: VND } },
    {
      $group: {
        _id: { $ifNull: ["$walletId", null] },
        income: INCOME,
        expense: EXPENSE,
        savingLines: SAVING,
        debtIn: sumIf({ $in: ["$debtKind", MONEY_IN_KINDS] }),
        debtOut: sumIf({ $in: ["$debtKind", MONEY_OUT_KINDS] }),
      },
    },
  ]);

// Both sides of every transfer in one question: { _id: { walletId, side }, total }
const TRANSFER_ENDS = [
  { walletId: "$fromWalletId", side: "transfersOut" },
  { walletId: "$toWalletId", side: "transfersIn" },
];
const loadTransferRows = (owner) =>
  Transfer.aggregate([
    { $match: { userId: owner } },
    { $project: { amount: 1, ends: TRANSFER_ENDS } },
    { $unwind: "$ends" },
    { $group: { _id: "$ends", total: { $sum: "$amount" } } },
  ]);

const loadMonthRows = (inTrend) =>
  Transaction.aggregate([
    { $match: inTrend },
    { $group: { _id: monthOf("$date"), income: INCOME, expense: EXPENSE, saving: SAVING } },
  ]);

async function loadDays(month, inMonth) {
  const rows = await Transaction.aggregate([
    { $match: { ...inMonth, type: "expense" } },
    { $group: { _id: dayOf("$date"), total: { $sum: "$amount" }, saving: SAVING } },
  ]);
  return fillGaps("date", monthDays(month), rows, { total: 0, saving: 0 });
}

async function loadSpending(owner, month, currency, findCategories) {
  const previousMonth = shiftMonth(month, -1);
  const [rows, categories] = await Promise.all([
    Transaction.aggregate([
      { $match: { ...inMonths(owner, previousMonth, month, currency), type: "expense" } },
      // Of the month before only the days that this month is compared with
      { $match: { $or: [{ date: { $lt: comparedRange(month).to } }, { date: { $gte: monthRange(month).from } }] } },
      {
        $group: {
          _id: { categoryId: "$categoryId", month: monthOf("$date") },
          total: { $sum: "$amount" },
          days: { $addToSet: dayOf("$date") },
          fromRules: FROM_RULES,
          largestOther: LARGEST_OTHER,
        },
      },
    ]),
    findCategories(),
  ]);
  const byMonth = new Map(rows.map((row) => [`${row._id.month} ${row._id.categoryId}`, row]));
  return categories
    .map((category) => ({
      category,
      now: byMonth.get(`${month} ${category._id}`),
      before: byMonth.get(`${previousMonth} ${category._id}`),
    }))
    .filter(({ now, before }) => now || before)
    .map(({ category, now, before }) => ({
      category,
      total: now?.total ?? 0,
      previousTotal: before?.total ?? 0,
      dayCount: now?.days.length ?? 0,
      paidOnce: now ? now.fromRules + now.largestOther : 0,
    }))
    .sort((a, b) => b.total - a.total || a.category.name.localeCompare(b.category.name, "en"));
}

// The money of one user, each part read from the database once at most. The dashboard needs the wallets, the goals, the
// debts and the month together: the services it asks share one set of books, so none reads again what another one read.
// For reading only: after a write, open new ones.
export function openBooks(userId) {
  const owner = toObjectId(userId);
  const parts = new Map();
  // Promise.resolve: a Mongoose query is sent each time it is awaited, a promise is not
  const once = (name, load) => {
    if (!parts.has(name)) parts.set(name, Promise.resolve(load()));
    return parts.get(name);
  };

  const books = {
    // Every category, the hidden one of the savings lines too
    categories: () => once("categories", () => Category.find({ userId })),
    wallets: () => once("wallets", () => loadWallets(userId)),
    defaultWallet: async () => (await books.wallets()).find((wallet) => wallet.isDefault),
    goals: () => once("goals", () => Goal.find({ userId })),
    debts: () => once("debts", () => Debt.find({ userId })),
    // The openings and the payments of every debt, oldest first
    debtTransactions: () => once("debtTransactions", () => Transaction.find({ userId, debtId: { $exists: true } }).sort(OLDEST_FIRST)),
    budgets: (month) => once(`budgets ${month}`, () => Budget.find({ userId, month })),
    walletRows: () => once("walletRows", () => loadWalletRows(owner)),
    transferRows: () => once("transferRows", () => loadTransferRows(owner)),

    // Income, expense and savings of the months that end with this one, as many as the chart shows unless `count` says
    // less: { _id: "2026-10", income, expense, saving }. A month without transactions has no row.
    monthRows: (month, currency, count = TREND_MONTHS) =>
      once(`${count} months to ${month} ${currency}`, () =>
        loadMonthRows(inMonths(owner, shiftMonth(month, 1 - count), month, currency))
      ),

    // Every day of the month, the 1st first: { date, total, saving }. total is the whole expense of the day, saving the
    // part of it that was set aside for savings goals.
    days: (month, currency) => once(`days ${month} ${currency}`, () => loadDays(month, inMonths(owner, month, month, currency))),

    // The expense categories of the month and of the days before that it is compared with (see comparedRange):
    // { category, total, previousTotal, dayCount, paidOnce }, the biggest total of the month first. Savings taken back can
    // make the total of their category negative. dayCount: on how many days of the month there was an expense. paidOnce: the
    // part of the total that is not spent again every few days, which is what recurring rules added (the rent) and the
    // biggest of the other payments.
    spending: (month, currency) =>
      once(`spending ${month} ${currency}`, () => loadSpending(owner, month, currency, books.categories)),
  };
  return books;
}
