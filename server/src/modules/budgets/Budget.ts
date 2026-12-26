import mongoose, { type HydratedDocumentFromSchema } from "mongoose";
import { publicJson } from "../../core/db/modelJson.ts";
import { versioned } from "../../core/db/version.ts";
import { MONTH_REGEX } from "../../core/time/month.ts";

const ObjectId = mongoose.Schema.Types.ObjectId;

const budgetSchema = new mongoose.Schema(
  {
    // Owner of the budget; always taken from the token, never from the request body
    userId: { type: ObjectId, ref: "User", required: true },
    // Always an expense category of the same user (checked by the service)
    categoryId: { type: ObjectId, ref: "Category", required: true },
    // "YYYY-MM", counted in Vietnam time like every month filter
    month: { type: String, required: true, match: MONTH_REGEX },
    // Spending limit in VND
    amount: { type: Number, required: true, min: [0.000001, "Amount must be greater than 0"] },
  },
  { timestamps: true, ...versioned }
);

// One budget per category and month for each user
budgetSchema.index({ userId: 1, categoryId: 1, month: 1 }, { unique: true });
// The list of one month (GET /budgets?month=) and the copy from one month to another
budgetSchema.index({ userId: 1, month: 1 });

budgetSchema.set("toJSON", publicJson({ categoryId: "category" }));

export type BudgetDocument = HydratedDocumentFromSchema<typeof budgetSchema>;
export default mongoose.model("Budget", budgetSchema);
