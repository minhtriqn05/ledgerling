import { together } from "../../core/db/change.ts";
import { VND } from "../../core/money/currency.ts";
import { currentMonth, todayInVietnam } from "../../core/time/month.ts";
import { budgetsOfMonth } from "../budgets/budgetService.ts";
import type { Books } from "../ledger/books.ts";
import { openBooksOfToday } from "../recurring/dueRules.ts";
import { buildInsights, type BudgetPace } from "./insightRules.ts";
import type { WhichMonth } from "./reportSchema.ts";
import { loadMonth } from "./reportService.ts";

// The budgets of the month, each with what the forecast needs to know of its category (see the spending of the books)
async function loadBudgets(userId: string, month: string, books: Books): Promise<BudgetPace[]> {
  const [budgets, spending] = await together(() => budgetsOfMonth(userId, month, books), () => books.spending(month, VND));
  const byCategory = new Map(spending.map(({ category, dayCount, paidOnce }) => [category.id, { dayCount, paidOnce }]));
  return budgets.map(({ amount, spent, category }) => ({ amount, spent, category, ...(byCategory.get(String(category._id)) ?? { dayCount: 0, paidOnce: 0 }) }));
}

export async function getInsights(userId: string, { month = currentMonth(), currency = VND }: WhichMonth, openedBooks?: Books) {
  const books = openedBooks ?? (await openBooksOfToday(userId));
  const today = todayInVietnam();
  const [numbers, budgets] = await together(
    () => loadMonth(userId, { month, currency, today }, books),
    // Budgets are in VND and only matter while the month is running
    () => (month === today.slice(0, 7) && currency === VND ? loadBudgets(userId, month, books) : [])
  );
  return { month, currency, insights: buildInsights({ month, ...numbers, budgets, today }) };
}
