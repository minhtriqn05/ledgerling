import type { z } from "zod";
import { cardsOf, withCards } from "../../core/cards.ts";
import { together } from "../../core/db/change.ts";
import { checkVersion } from "../../core/db/version.ts";
import { fail } from "../../core/errors.ts";
import { VND } from "../../core/money/currency.ts";
import { currentMonth } from "../../core/time/month.ts";
import type { CategoryDoc } from "../categories/Category.ts";
import { findOwnedCategory } from "../categories/categoryService.ts";
import { openBooks, type Books } from "../ledger/books.ts";
import { openBooksOfToday } from "../recurring/dueRules.ts";
import Budget, { type BudgetDocument } from "./Budget.ts";
import type { budgetChanges, newBudget, twoMonths, whichBudgets } from "./budgetSchema.ts";

// Shows the category's name and color instead of just its id
const CATEGORY_FIELDS = "name color icon";
// Below 80% a budget is "ok", from 80% up to 100% (the limit itself included) "warning", above 100% "over"
const WARNING_PERCENT = 80;
const OVER_PERCENT = 100;

// Filtering by userId as well means another user's budget looks like it does not exist (404)
async function findOwned(userId: string, id: string): Promise<BudgetDocument> {
  const budget = await Budget.findOne({ _id: id, userId });
  if (!budget) throw fail("BUDGET_NOT_FOUND", "Budget not found");
  return budget;
}

// The status uses the exact ratio, not the rounded number that is shown: 79.96% is shown as 80 but is still "ok", and
// 100.04% is shown as 100 but is "over". Spending exactly the limit is still a warning.
function statusOf(exactPercent: number) {
  if (exactPercent > OVER_PERCENT) return "over";
  return exactPercent >= WARNING_PERCENT ? "warning" : "ok";
}

// The budget as JSON plus how much of it is used. percent is shown with 1 decimal (85.3).
function withProgress(budget: BudgetDocument, spent: number) {
  const exactPercent = (spent / budget.amount) * 100;
  return {
    ...budget.toJSON(),
    category: budget.categoryId as unknown as Pick<CategoryDoc, "_id" | "name" | "color" | "icon">,
    spent,
    remaining: budget.amount - spent,
    percent: Math.round(exactPercent * 10) / 10,
    status: statusOf(exactPercent),
  };
}

// The budgets of a month with their progress, sorted by category name. A budget has no currency: it is in VND, so only VND
// expenses count as spent.
export async function budgetsOfMonth(userId: string, month: string, books: Books = openBooks(userId)) {
  const [budgets, spending, categories] = await together(() => books.budgets(month), () => books.spending(month, VND), books.categories);
  const spent = new Map(spending.map(({ category, total }) => [category.id, total]));
  const cards = { category: cardsOf(categories, CATEGORY_FIELDS) };
  return budgets
    .map((budget) => withCards(withProgress(budget, spent.get(String(budget.categoryId)) ?? 0), cards))
    .sort((a, b) => a.category.name.localeCompare(b.category.name, "en"));
}

export const listBudgets = async (userId: string, { month = currentMonth() }: z.output<typeof whichBudgets>) =>
  budgetsOfMonth(userId, month, await openBooksOfToday(userId));

// The budget of a category in a month with its progress, or undefined when there is none
export async function findBudgetProgress(userId: string, categoryId: unknown, month: string) {
  const budgets = await budgetsOfMonth(userId, month);
  return budgets.find(({ category }) => String(category._id) === String(categoryId));
}

export async function createBudget(userId: string, { categoryId, month, amount }: z.output<typeof newBudget>) {
  const category = await findOwnedCategory(userId, categoryId);
  if (category.type !== "expense") throw fail("BUDGET_EXPENSE_ONLY", "Budgets are only for expense categories");
  if (await Budget.exists({ userId, categoryId, month })) throw fail("BUDGET_EXISTS", "Budget already exists for this category and month");

  await Budget.create({ userId, categoryId, month, amount });
  return findBudgetProgress(userId, categoryId, month);
}

// Copies the user's budgets of fromMonth to toMonth. A category that already has a budget in toMonth keeps it.
export async function copyBudgets(userId: string, { fromMonth, toMonth }: z.output<typeof twoMonths>) {
  const [source, there] = await together(() => Budget.find({ userId, month: fromMonth }), () => Budget.find({ userId, month: toMonth }));
  const taken = new Set(there.map(({ categoryId }) => String(categoryId)));
  const missing = source.filter(({ categoryId }) => !taken.has(String(categoryId)));
  if (missing.length > 0) await Budget.insertMany(missing.map(({ categoryId, amount }) => ({ userId, categoryId, amount, month: toMonth })));
  return { copied: missing.length };
}

export async function updateBudget(userId: string, id: string, { version, amount }: z.output<typeof budgetChanges>) {
  const budget = await findOwned(userId, id);
  const shown = () => findBudgetProgress(userId, budget.categoryId, budget.month);
  await checkVersion(budget, version, shown);
  await budget.set({ amount }).save();
  return shown();
}

export async function deleteBudget(userId: string, id: string) {
  const budget = await findOwned(userId, id);
  await budget.deleteOne();
  return { _id: budget._id };
}
