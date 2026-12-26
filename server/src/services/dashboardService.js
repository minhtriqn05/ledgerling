import { currentMonth } from "../utils/month.js";
import { budgetsOfMonth } from "./budgetService.js";
import { listDebts } from "./debtService.js";
import { listGoals } from "./goalService.js";
import { getInsights } from "./insightService.js";
import { openBooksOfToday } from "./recurringService.js";
import { getDaily, getSummary } from "./statsService.js";
import { newestTransactions } from "./transactionListService.js";
import { listWallets } from "./walletService.js";

// Everything the dashboard shows of a month, with one request. Each part is exactly the answer of its own route, so the app
// keeps it as such: Savings then opens without asking again, and Wallets, Debts and Budgets ask only for what is missing.
export async function getDashboard(userId, { month = currentMonth() }) {
  const books = await openBooksOfToday(userId);
  const [summary, daily, insights, budgets, recent, wallets, goals, debts] = await Promise.all([
    getSummary(userId, { month }, books),
    getDaily(userId, { month }, books),
    getInsights(userId, { month }, books),
    budgetsOfMonth(userId, month, books),
    newestTransactions(userId, month, books),
    listWallets(userId, books),
    listGoals(userId, books),
    listDebts(userId, {}, books),
  ]);
  return { month, summary, daily, insights, budgets, recent, wallets, goals, debts };
}
