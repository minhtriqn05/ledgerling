import mongoose, { type HydratedDocumentFromSchema } from "mongoose";
import { publicJson } from "../../core/db/modelJson.ts";
import { versioned } from "../../core/db/version.ts";
import { FREQUENCIES } from "./recurrence.ts";

const ObjectId = mongoose.Schema.Types.ObjectId;

const recurringRuleSchema = new mongoose.Schema(
  {
    // Owner of the rule; always taken from the token, never from the request body
    userId: { type: ObjectId, ref: "User", required: true },
    categoryId: { type: ObjectId, ref: "Category", required: true },
    // Where the money goes in or out. None: the default wallet, like every rule from before rules had a wallet
    walletId: { type: ObjectId, ref: "Wallet" },
    // In VND, like the transactions the rule creates
    amount: { type: Number, required: true, min: [0.000001, "Amount must be greater than 0"] },
    note: { type: String, default: "", trim: true, maxlength: 200 },
    frequency: { type: String, required: true, enum: FREQUENCIES },
    // All three dates are stored at noon Vietnam time, so one day is always exactly one Date
    startDate: { type: Date, required: true },
    // The next date to create a transaction for
    nextRunDate: { type: Date, required: true },
    // The last day that can run; null means the rule never ends
    endDate: { type: Date, default: null },
    active: { type: Boolean, default: true },
  },
  { timestamps: true, ...versioned }
);

// Speeds up the search for due rules
recurringRuleSchema.index({ userId: 1, active: 1, nextRunDate: 1 });
// Those of everybody that are due (modules/reminders)
recurringRuleSchema.index({ active: 1, nextRunDate: 1 });
// Speeds up the check made before a category is deleted
recurringRuleSchema.index({ userId: 1, categoryId: 1 });

// ended tells the client that the rule has passed its end date and will not run again
recurringRuleSchema.set(
  "toJSON",
  publicJson({ categoryId: "category", walletId: "wallet" }, (json) => {
    const { endDate, nextRunDate } = json as { endDate?: Date | null; nextRunDate: Date };
    json.ended = Boolean(endDate && nextRunDate > endDate);
  })
);

export type RuleDocument = HydratedDocumentFromSchema<typeof recurringRuleSchema>;
export default mongoose.model("RecurringRule", recurringRuleSchema);
