import { z } from "zod";
import { say } from "../../core/errors.ts";
import { amount, changes, id, locked, month } from "../../core/fields.ts";
import { document } from "../../core/http/answers.ts";
import { withId } from "../../core/http/params.ts";
import { CategorySummary } from "../categories/categorySchema.ts";

const limit = amount.meta({ description: "Spending limit in whole VND, 1 to 999,999,999,999", example: 5000000 });

export const newBudget = z.object({
  categoryId: id("Category").meta({ description: "Id of one of your expense categories (GET /categories?type=expense)", example: "6720b1b2c3d4e5f601234568" }),
  month: month(),
  amount: limit,
});

// A budget for another category or month is a new budget
const ONLY_AMOUNT = say("VALIDATION_ERROR", "Only the amount can be changed");
export const budgetChanges = changes({ categoryId: locked(ONLY_AMOUNT), month: locked(ONLY_AMOUNT), amount: limit.optional() });

export const twoMonths = z
  .object({ fromMonth: month("From month").meta({ example: "2026-09" }), toMonth: month("To month") })
  .refine(({ fromMonth, toMonth }) => fromMonth !== toMonth, say("VALIDATION_ERROR", "From month and to month must be different"));

export const whichBudgets = z.object({ month: month().optional().meta({ description: "In Vietnam time (UTC+7). Left out: the current month." }) });
export const budgetId = withId("BUDGET_NOT_FOUND", "Budget not found");

export const Budget = document({
  category: CategorySummary,
  month: z.string().meta({ example: "2026-10" }),
  amount: z.number().meta({ description: "Spending limit in VND", example: 5000000 }),
  spent: z.number().meta({ description: "The expense of the category in the month, in VND (other currencies are not counted)", example: 4250000 }),
  remaining: z.number().meta({ description: "amount - spent, negative when over budget", example: 750000 }),
  percent: z.number().meta({ description: "spent / amount in %, rounded to 1 decimal", example: 85 }),
  status: z
    .enum(["ok", "warning", "over"])
    .meta({ description: "ok below 80%, warning from 80% up to 100% (the limit itself included), over above 100%", example: "warning" }),
}).meta({ id: "Budget" });

export const copied = z.strictObject({ copied: z.number().int().meta({ example: 3 }) });
