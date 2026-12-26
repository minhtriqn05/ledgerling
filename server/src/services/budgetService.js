import mongoose from "mongoose";
import Budget from "../models/Budget.js";
import Category from "../models/Category.js";
import Transaction from "../models/Transaction.js";
import { httpError } from "../utils/httpError.js";
import { currentMonth, monthRange } from "../utils/month.js";
import { processDueRules } from "./recurringService.js";

// Shows the category's name and color instead of just its id
const CATEGORY_FIELDS = "name color icon";
// A budget has no currency: it is in VND, so only VND expenses count as spent
const BUDGET_CURRENCY = "VND";
// Below 80% a budget is "ok", from 80% up to 100% (the limit itself included) "warning", above 100% "over"
const WARNING_PERCENT = 80;
const OVER_PERCENT = 100;

// The category must belong to the same user (otherwise 404, as if it did not exist) and be an expense category
async function findOwnedExpenseCategory(userId, categoryId) {
  const category = await Category.findOne({ _id: categoryId, userId }).select("type").lean();
  if (!category) throw httpError(404, "Category not found", "CATEGORY_NOT_FOUND");
  if (category.type !== "expense") throw httpError(400, "Budgets are only for expense categories", "BUDGET_EXPENSE_ONLY");
  return category;
}

// Filtering by userId as well means another user's budget looks like it does not exist (404)
async function findOwned(userId, id) {
  const budget = await Budget.findOne({ _id: id, userId }).populate("categoryId", CATEGORY_FIELDS);
  if (!budget) throw httpError(404, "Budget not found", "BUDGET_NOT_FOUND");
  return budget;
}

// Total VND expense of each category in the month, as a Map: category id (string) -> total.
// One aggregation for all the budgets of the month. A category without expenses is not in the Map.
async function spentByCategory(userId, month, categoryIds) {
  const { from, to } = monthRange(month);
  const totals = await Transaction.aggregate([
    {
      $match: {
        // aggregate() does not cast types like find(), so the id from the token must become an ObjectId
        userId: new mongoose.Types.ObjectId(userId),
        type: "expense",
        currency: BUDGET_CURRENCY,
        categoryId: { $in: categoryIds },
        date: { $gte: from, $lt: to },
      },
    },
    { $group: { _id: "$categoryId", total: { $sum: "$amount" } } },
  ]);
  return new Map(totals.map((t) => [String(t._id), t.total]));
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

// Spent of a single budget (after create or update)
async function progressOf(userId, budget) {
  const spent = await spentByCategory(userId, budget.month, [budget.categoryId._id]);
  return withProgress(budget, spent.get(String(budget.categoryId._id)) ?? 0);
}

// The budget of a category in a month with its progress, or null when there is none (used by the notifications)
export async function findBudgetProgress(userId, categoryId, month) {
  const budget = await Budget.findOne({ userId, categoryId, month }).populate("categoryId", CATEGORY_FIELDS);
  return budget ? progressOf(userId, budget) : null;
}

// GET /budgets: the recurring transactions that are due are created first, so "spent" includes them
export async function listBudgets(userId, { month = currentMonth() }) {
  await processDueRules(userId);
  return budgetsOfMonth(userId, month);
}

// The budgets of a month with their progress, sorted by category name. The insights use it after their own processDueRules.
export async function budgetsOfMonth(userId, month) {
  const budgets = await Budget.find({ userId, month }).populate("categoryId", CATEGORY_FIELDS);
  if (budgets.length === 0) return [];

  const spent = await spentByCategory(
    userId,
    month,
    budgets.map((b) => b.categoryId._id)
  );

  return budgets
    .map((b) => withProgress(b, spent.get(String(b.categoryId._id)) ?? 0))
    .sort((a, b) => a.category.name.localeCompare(b.category.name, "en"));
}

export async function createBudget(userId, { categoryId, month, amount }) {
  await findOwnedExpenseCategory(userId, categoryId);

  // Friendly message first; the unique index is the safety net if two requests race
  const existing = await Budget.exists({ userId, categoryId, month });
  if (existing) throw httpError(409, "Budget already exists for this category and month", "BUDGET_EXISTS");

  const budget = await Budget.create({ userId, categoryId, month, amount });
  await budget.populate("categoryId", CATEGORY_FIELDS);
  return progressOf(userId, budget);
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
  return progressOf(userId, budget);
}

export async function deleteBudget(userId, id) {
  const budget = await findOwned(userId, id);
  await budget.deleteOne();
  return { _id: budget._id };
}
