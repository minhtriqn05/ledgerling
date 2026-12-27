import { z } from "zod";
import { deleted } from "../../core/http/answers.ts";
import { get, patch, post, remove, type RouteGroup } from "../../core/http/route.ts";
import { Budget, budgetChanges, budgetId, copied, newBudget, twoMonths, whichBudgets } from "./budgetSchema.ts";
import * as budgets from "./budgetService.ts";

export const budgetRoutes: RouteGroup = {
  path: "/budgets",
  tag: "Budgets",
  description: "A spending limit per expense category and month",
  access: "user",
  changes: ["budgets"],
  routes: [
    get(
      "/",
      {
        summary: "List my budgets of a month, each with how much is already spent",
        description: "Sorted by category name. First creates the transactions of my recurring rules that are due up to today (see the Recurring tag).",
        query: whichBudgets,
        answer: z.array(Budget),
        errors: ["MONTH_INVALID"],
      },
      ({ userId, query }) => budgets.listBudgets(userId, query)
    ),
    post(
      "/",
      {
        summary: "Create a monthly budget for one of my expense categories",
        body: newBudget,
        status: 201,
        answer: Budget,
        errors: ["MONTH_INVALID", "AMOUNT_INVALID", "BUDGET_EXPENSE_ONLY", "CATEGORY_NOT_FOUND", "BUDGET_EXISTS"],
      },
      ({ userId, body }) => budgets.createBudget(userId, body)
    ),
    post(
      "/copy",
      {
        summary: "Copy my budgets from one month to another",
        description:
          "Creates, in toMonth, a budget with the same category and amount for every budget of fromMonth. A category that already has a budget in toMonth is skipped. copied is 0 when there was nothing to copy.",
        body: twoMonths,
        answer: copied,
        errors: ["MONTH_INVALID"],
      },
      ({ userId, body }) => budgets.copyBudgets(userId, body)
    ),
    patch(
      "/:id",
      {
        summary: "Change the amount of a budget (category and month cannot be changed)",
        params: budgetId,
        body: budgetChanges,
        answer: Budget,
        errors: ["AMOUNT_INVALID", "BUDGET_NOT_FOUND", "VERSION_CONFLICT"],
      },
      ({ userId, params, body }) => budgets.updateBudget(userId, params.id, body)
    ),
    remove(
      "/:id",
      { summary: "Delete a budget (its transactions are not touched)", params: budgetId, answer: deleted, errors: ["BUDGET_NOT_FOUND"] },
      ({ userId, params }) => budgets.deleteBudget(userId, params.id)
    ),
  ],
};
