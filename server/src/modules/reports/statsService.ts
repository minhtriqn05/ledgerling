import { together } from "../../core/db/change.ts";
import { VND } from "../../core/money/currency.ts";
import { currentMonth } from "../../core/time/month.ts";
import { debtTotals } from "../debts/debtService.ts";
import { openBooks, type Books, type Spending } from "../ledger/books.ts";
import type { MonthTotals } from "../ledger/sums.ts";
import { openBooksOfToday } from "../recurring/dueRules.ts";
import { walletTotals } from "../wallets/walletService.ts";
import type { WhichMonth } from "./reportSchema.ts";

// The chart of the dashboard: the chosen month and the five before it
const TREND_MONTHS = 6;

// The expense of a month is what was really spent plus the money set aside for savings goals (savingExpense, a withdrawal
// lowers it). Debt transactions are neither income nor expense, so they are in none of these numbers.
const toTotals = ({ income, expense, saving }: MonthTotals) => ({
  totalIncome: income,
  totalExpense: expense,
  actualExpense: expense - saving,
  savingExpense: saving,
  balance: income - expense,
});

// The same numbers for the head of the transaction list
export async function getMonthTotals(userId: string, { month = currentMonth(), currency = VND }: WhichMonth) {
  const [totals] = await openBooks(userId).totals(month, currency, 1);
  return { month, ...toTotals(totals!) };
}

// The donut of the month: a category whose month adds up to 0 or less, like savings taken back, cannot be drawn
const toSlices = (spending: Spending[]) =>
  spending
    .filter(({ total }) => total > 0)
    .map(({ category: { _id, name, color, icon, type }, total, previousTotal }) => ({ categoryId: _id, name, color, icon, type, total, previousTotal }));

// The totals of a month, its categories and the months before it. accounts is the money now, whatever the month: the three
// numbers of all the wallets together, and what is still to pay back or to collect on the open debts. hasTransactions is
// there because totals of 0 do not say it: a debt that was borrowed and paid back adds up to 0.
export async function getSummary(userId: string, { month = currentMonth(), currency = VND }: WhichMonth, openedBooks?: Books) {
  const books = openedBooks ?? (await openBooksOfToday(userId));
  const [byMonth, spending, wallets, debts, hasTransactions] = await together(
    () => books.totals(month, currency, TREND_MONTHS),
    () => books.spending(month, currency),
    () => walletTotals(userId, books),
    () => debtTotals(userId, books),
    books.hasTransactions
  );
  return {
    month,
    currency,
    ...toTotals(byMonth.at(-1)!),
    expenseByCategory: toSlices(spending),
    byMonth,
    accounts: { ...wallets, ...debts },
    hasTransactions,
  };
}

// The expense of every day of a month for the daily chart, the 1st first, a day without expenses with 0
export async function getDaily(userId: string, { month = currentMonth(), currency = VND }: WhichMonth, openedBooks?: Books) {
  const books = openedBooks ?? (await openBooksOfToday(userId));
  const days = await books.days(month, currency);
  return { month, currency, days: days.map(({ date, total, saving }) => ({ date, actual: total - saving, saving })) };
}
