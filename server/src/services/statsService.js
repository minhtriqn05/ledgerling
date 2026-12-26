import Transaction from "../models/Transaction.js";
import { fillGaps } from "../utils/aggregation.js";
import { VND } from "../utils/currency.js";
import { currentMonth, monthsFrom, shiftMonth } from "../utils/month.js";
import { TREND_MONTHS, openBooks } from "./books.js";
import { debtTotals } from "./debtService.js";
import { openBooksOfToday } from "./recurringService.js";
import { walletTotals } from "./walletService.js";

const NOTHING = { income: 0, expense: 0, saving: 0 };

// The numbers of a month, from its row { income, expense, saving }. The expense of a month is what was really spent plus the
// money set aside for savings goals (savingExpense, a withdrawal lowers it). Debt transactions are neither income nor
// expense, so they are in none of these numbers.
const toTotals = ({ income, expense, saving }) => ({
  totalIncome: income,
  totalExpense: expense,
  actualExpense: expense - saving,
  savingExpense: saving,
  balance: income - expense,
});

// The same numbers for the head of the transaction list
export async function getMonthTotals(userId, { month = currentMonth(), currency = VND }) {
  const [row] = await openBooks(userId).monthRows(month, currency, 1);
  return { month, ...toTotals(row ?? NOTHING) };
}

// The donut of the month: a category whose month adds up to 0 or less, like savings taken back, cannot be drawn
const toSlices = (spending) =>
  spending
    .filter(({ total }) => total > 0)
    .map(({ category: { _id, name, color, icon, type }, total }) => ({ categoryId: _id, name, color, icon, type, total }));

// False only for an account without a single transaction, of any kind and in any month
export const hasTransactions = async (userId) => Boolean(await Transaction.exists({ userId }));

// The totals of a month, its categories and the months before it, computed by MongoDB.
// accounts is the money now, whatever the month: the three numbers of all the wallets together (balance, saved,
// available) and what is still to pay back (payable) or to collect (receivable) on the open debts.
// hasTransactions is there because totals of 0 do not say it: a debt that was borrowed and paid back, or money set aside and
// taken back, adds up to 0.
export async function getSummary(userId, { month = currentMonth(), currency = VND }, openedBooks) {
  const books = openedBooks ?? (await openBooksOfToday(userId));
  const [monthRows, spending, wallets, debts] = await Promise.all([
    books.monthRows(month, currency),
    books.spending(month, currency),
    walletTotals(userId, books),
    debtTotals(userId, books),
  ]);

  // Always 6 points, oldest first; the last one is the chosen month
  const byMonth = fillGaps("month", monthsFrom(shiftMonth(month, 1 - TREND_MONTHS), TREND_MONTHS), monthRows, NOTHING);
  return {
    month,
    currency,
    ...toTotals(byMonth.at(-1)),
    expenseByCategory: toSlices(spending),
    byMonth,
    accounts: { ...wallets, ...debts },
    // A month of the chart with a transaction of any kind has a row, so most accounts need no other query
    hasTransactions: monthRows.length > 0 || (await hasTransactions(userId)),
  };
}

// The expense of every day of a month, for the daily chart of the dashboard: { date, actual, saving } per day, the
// 1st first. actual is what was really spent; saving is the money set aside for goals that day (negative when more was
// taken back than set aside). A day without expenses is there too, with 0.
export async function getDaily(userId, { month = currentMonth(), currency = VND }, openedBooks) {
  const books = openedBooks ?? (await openBooksOfToday(userId));
  const days = await books.days(month, currency);
  return { month, currency, days: days.map(({ date, total, saving }) => ({ date, actual: total - saving, saving })) };
}
