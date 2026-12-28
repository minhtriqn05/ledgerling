import { cardsOf } from "../../core/cards.ts";
import { together } from "../../core/db/change.ts";
import { VND } from "../../core/money/currency.ts";
import { currentMonth, currentYear, monthProgress, monthRange, shiftMonth } from "../../core/time/month.ts";
import type { CategoryDoc } from "../categories/Category.ts";
import type { Books, Spending } from "../ledger/books.ts";
import { openBooksOfToday } from "../recurring/dueRules.ts";
import Transaction, { type TransactionDocument } from "../transactions/Transaction.ts";
import type { WhichMonth, WhichYear } from "./reportSchema.ts";

// The report lists the 5 biggest categories and tags
const TOP_LIMIT = 5;

const round1 = (number: number) => Math.round(number * 10) / 10;

// How much `current` changed from `previous`, in percent with 1 decimal (+12.5 or -8). null when there is nothing to
// compare with (previous is 0). The sign is relative to the size of `previous`, so a balance that goes from -100 to -50 is
// +50 (better), not -50.
export function changePercent(current: number, previous: number): number | null {
  if (!previous) return null;
  return round1(((current - previous) / Math.abs(previous)) * 100);
}

const withBalance = ({ income, expense }: { income: number; expense: number }) => ({ income, expense, balance: income - expense });

// The single biggest expense of the month (the latest one when two are equal). Money set aside for a savings goal counts in
// the expenses, but it was not spent, so a savings line is never "the largest expense".
function findLargest(userId: string, month: string, currency: string) {
  const { from, to } = monthRange(month);
  return Transaction.findOne({ userId, currency, date: { $gte: from, $lt: to }, type: "expense", goalId: { $exists: false } }).sort({ amount: -1, date: -1 });
}

const toLargestExpense = ({ _id, amount, note, date, categoryId }: TransactionDocument, categories: CategoryDoc[]) => ({
  _id,
  amount,
  note,
  date,
  category: cardsOf(categories, "name color icon")(categoryId),
});

// The expense categories with their share of this month and their change from the days before it is compared with
function withShares(spending: Spending[]) {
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

// What went out on a day: savings taken back lower the expense of the month, but they do not undo the spending of their day
const wentOut = ({ total, saving }: { total: number; saving: number }) => total - Math.min(saving, 0);

// How many of the first `completedDays` days had no expense. Today may still get one, so only finished days count. A day
// whose only line took savings back (a total below 0) is one too.
const countNoSpendDays = (days: { total: number; saving: number }[], completedDays: number) =>
  days.slice(0, completedDays).filter(({ total, saving }) => total - saving <= 0 && saving <= 0).length;

// The month as the report and the insights see it: { report, categories, saving }. `report` is what the API sends (top 5
// only), without its tags. The two others are for the insights: `categories` lists EVERY expense category of the two months
// but the savings one (setting more money aside is never a warning), and `saving` is the part of the month's expense that
// was set aside for goals, not spent. `today` only decides how many days of the month have passed.
export async function loadMonth(userId: string, { month, currency, today }: { month: string; currency: string; today?: string }, books: Books) {
  const [[own], before, spending, dailyExpense, largest, allCategories] = await together(
    () => books.totals(month, currency, 1),
    () => books.totalsBefore(month, currency),
    () => books.spending(month, currency),
    () => books.days(month, currency),
    () => findLargest(userId, month, currency),
    books.categories
  );
  const [totals, previousTotals] = [withBalance(own!), withBalance(before)];
  const change = (field: "income" | "expense" | "balance") => changePercent(totals[field], previousTotals[field]);
  const categories = withShares(spending);
  const { elapsedDays, completedDays } = monthProgress(month, today);

  const report = {
    month,
    currency,
    totals,
    previousMonth: shiftMonth(month, -1),
    previousTotals,
    changes: { income: change("income"), expense: change("expense"), balance: change("balance") },
    topCategories: categories.filter(({ total }) => total > 0).slice(0, TOP_LIMIT),
    dailyExpense,
    // Below 0 when more savings were taken back than was spent: nothing was spent per day then
    averagePerDay: elapsedDays > 0 ? Math.round(Math.max(0, totals.expense) / elapsedDays) : 0,
    noSpendDays: countNoSpendDays(dailyExpense, completedDays),
    largestExpense: largest && toLargestExpense(largest, allCategories),
  };
  return {
    report,
    categories: categories.filter(({ type }) => type !== "saving"),
    saving: dailyExpense.reduce((sum, day) => sum + day.saving, 0),
  };
}

export async function getMonthlyReport(userId: string, { month = currentMonth(), currency = VND }: WhichMonth) {
  const books = await openBooksOfToday(userId);
  const [{ report }, tags, before] = await together(
    () => loadMonth(userId, { month, currency }, books),
    () => books.tags(month, currency),
    () => books.days(shiftMonth(month, -1), currency)
  );
  return { ...report, previousDailyExpense: before.map(wentOut), topTags: tags.slice(0, TOP_LIMIT) };
}

// Income and expense of the 12 months of a year (each with the expense of that month a year earlier), the totals of the year
// and the month with the most spending
export async function getYearlyReport(userId: string, { year = Number(currentYear()), currency = VND }: WhichYear) {
  const books = await openBooksOfToday(userId);
  const both = await books.totals(`${year}-12`, currency, 24);
  const months = both.slice(12).map((one, index) => ({ month: one.month, ...withBalance(one), saving: one.saving, previousExpense: both[index]!.expense }));
  const sum = (field: "income" | "expense") => months.reduce((total, one) => total + one[field], 0);
  // The first month wins a tie
  const biggest = months.reduce((best, one) => (one.expense > best.expense ? one : best));
  return {
    year,
    currency,
    months,
    totals: withBalance({ income: sum("income"), expense: sum("expense") }),
    topExpenseMonth: biggest.expense > 0 ? { month: biggest.month, expense: biggest.expense } : null,
  };
}
