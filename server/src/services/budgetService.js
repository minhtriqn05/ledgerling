import Budget from "../models/Budget.js";
import { cardsOf, withCards } from "../utils/cards.js";
import { VND } from "../utils/currency.js";
import { httpError } from "../utils/httpError.js";
import { currentMonth } from "../utils/month.js";
import { openBooks } from "./books.js";
import { findOwnedCategory } from "./categoryService.js";
import { openBooksOfToday } from "./recurringService.js";

// Shows the category's name and color instead of just its id
const CATEGORY_FIELDS = "name color icon";
// Below 80% a budget is "ok", from 80% up to 100% (the limit itself included) "warning", above 100% "over"
const WARNING_PERCENT = 80;
const OVER_PERCENT = 100;

// Filtering by userId as well means another user's budget looks like it does not exist (404)
async function findOwned(userId, id) {
  const budget = await Budget.findOne({ _id: id, userId });
  if (!budget) throw httpError(404, "Budget not found", "BUDGET_NOT_FOUND");
  return budget;
}

// The budget as JSON plus how much of it is used.
// percent is shown with 1 decimal (85.3). The status uses the exact ratio, not the rounded number,
// so 79.96% is shown as 80 but is still "ok" (it is below 80%), and 100.04% is shown as 100 but is "over".
// Spending exactly the limit is still a warning: the budget is over only once more than the limit is spent.
function withProgress(budget, spent) {
  const exactPercent = (spent / budget.amount) * 100;
  const percent = Math.round(exactPercent * 10) / 10;
  let status = "ok";
  if (exactPercent > OVER_PERCENT) status = "over";
  else if (exactPercent >= WARNING_PERCENT) status = "warning";

  return { ...budget.toJSON(), spent, remaining: budget.amount - spent, percent, status };
}

// The budget of a category in a month with its progress, or undefined when there is none
export async function findBudgetProgress(userId, categoryId, month) {
  const budgets = await budgetsOfMonth(userId, month);
  return budgets.find(({ category }) => category._id.equals(categoryId));
}

export async function listBudgets(userId, { month = currentMonth() }) {
  return budgetsOfMonth(userId, month, await openBooksOfToday(userId));
}

// The budgets of a month with their progress, sorted by category name. A budget has no currency: it is in VND, so only VND
// expenses count as spent.
export async function budgetsOfMonth(userId, month, books = openBooks(userId)) {
  const [budgets, spending, categories] = await Promise.all([
    books.budgets(month),
    books.spending(month, VND),
    books.categories(),
  ]);
  const spent = new Map(spending.map(({ category, total }) => [String(category._id), total]));
  const cards = { category: cardsOf(categories, CATEGORY_FIELDS) };
  return budgets
    .map((budget) => withCards(withProgress(budget, spent.get(String(budget.categoryId)) ?? 0), cards))
    .sort((a, b) => a.category.name.localeCompare(b.category.name, "en"));
}

export async function createBudget(userId, { categoryId, month, amount }) {
  const category = await findOwnedCategory(userId, categoryId);
  if (category.type !== "expense") throw httpError(400, "Budgets are only for expense categories", "BUDGET_EXPENSE_ONLY");

  // Friendly message first; the unique index is the safety net if two requests race
  const existing = await Budget.exists({ userId, categoryId, month });
  if (existing) throw httpError(409, "Budget already exists for this category and month", "BUDGET_EXISTS");

  await Budget.create({ userId, categoryId, month, amount });
  return findBudgetProgress(userId, categoryId, month);
}

// Copies the user's budgets of fromMonth to toMonth. A category that already has a budget in toMonth is skipped.
// Returns how many budgets were created.
export async function copyBudgets(userId, { fromMonth, toMonth }) {
  const source = await Budget.find({ userId, month: fromMonth });
  if (source.length === 0) return { copied: 0 };

  // One upsert per budget: $setOnInsert only writes when the budget does not exist yet, so an existing
  // budget keeps its amount. The unique index makes this safe even if two requests run at the same time.
  const result = await Budget.bulkWrite(
    source.map((b) => ({
      updateOne: {
        filter: { userId, categoryId: b.categoryId, month: toMonth },
        update: { $setOnInsert: { amount: b.amount } },
        upsert: true,
      },
    }))
  );
  return { copied: result.upsertedCount };
}

export async function updateBudget(userId, id, { amount }) {
  const budget = await findOwned(userId, id);
  budget.amount = amount;
  await budget.save();
  return findBudgetProgress(userId, budget.categoryId, budget.month);
}

export async function deleteBudget(userId, id) {
  const budget = await findOwned(userId, id);
  await budget.deleteOne();
  return { _id: budget._id };
}
