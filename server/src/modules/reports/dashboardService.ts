import { together } from "../../core/db/change.ts";
import { currentMonth } from "../../core/time/month.ts";
import { budgetsOfMonth } from "../budgets/budgetService.ts";
import { listCategories } from "../categories/categoryService.ts";
import { listDebts } from "../debts/debtService.ts";
import { openBooksOfToday } from "../recurring/dueRules.ts";
import { listGoals } from "../savings/goalService.ts";
import { listTags } from "../transactions/tagService.ts";
import { listTemplates } from "../transactions/templateService.ts";
import { newestTransactions } from "../transactions/transactionListService.ts";
import { listWallets } from "../wallets/walletService.ts";
import { getInsights } from "./insightService.ts";
import { getDaily, getSummary } from "./statsService.ts";

// Everything the dashboard shows of a month, with one request. Each part is exactly the answer of its own route, so the app
// keeps it as such: Savings then opens without asking again, and Wallets, Debts and Budgets ask only for what is missing.
export async function getDashboard(userId: string, { month = currentMonth() }: { month?: string }) {
  const books = await openBooksOfToday(userId);
  const [summary, daily, insights, budgets, recent, wallets, goals, debts] = await together(
    () => getSummary(userId, { month }, books),
    () => getDaily(userId, { month }, books),
    () => getInsights(userId, { month }, books),
    () => budgetsOfMonth(userId, month, books),
    () => newestTransactions(userId, month, books),
    () => listWallets(userId, books),
    () => listGoals(userId, books),
    () => listDebts(userId, {}, books)
  );
  return { month, summary, daily, insights, budgets, recent, wallets, goals, debts };
}

// The lists that fill the choices of a form or a filter. The numbers of a month can come along with them: the Transactions page shows
// both, and so it asks once.
const LISTS = {
  categories: (userId: string) => listCategories(userId, {}),
  wallets: (userId: string) => listWallets(userId),
  templates: listTemplates,
  tags: listTags,
  summary: (userId: string, month?: string) => getSummary(userId, { month }),
};
export type LookupName = keyof typeof LISTS;

// Several of them with one request, each exactly the answer of its own route: { categories: [...], wallets: [...] }
export async function getLookups(userId: string, names: readonly LookupName[], month?: string) {
  const lists = await together(...names.map((name) => () => LISTS[name](userId, month)));
  return Object.fromEntries(names.map((name, i) => [name, lists[i]]));
}
