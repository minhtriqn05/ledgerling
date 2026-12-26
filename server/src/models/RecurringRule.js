import mongoose from "mongoose";
import { checkedRules } from "../utils/memory.js";
import { publicJson } from "../utils/modelJson.js";

const recurringRuleSchema = new mongoose.Schema(
  {
    // Owner of the rule; always taken from the token, never from the request body
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true },
    // In VND, like the transactions the rule creates
    amount: { type: Number, required: true, min: [0.000001, "Amount must be greater than 0"] },
    note: { type: String, default: "", trim: true, maxlength: 200 },
    frequency: { type: String, required: true, enum: ["weekly", "monthly"] },
    // All three dates are stored at noon Vietnam time, so one day is always exactly one Date
    startDate: { type: Date, required: true },
    // The next date to create a transaction for
    nextRunDate: { type: Date, required: true },
    // The last day that can run; null means the rule never ends
    endDate: { type: Date, default: null },
    active: { type: Boolean, default: true },
  },
  // Adds createdAt and updatedAt
  { timestamps: true }
);

// Speeds up the search for due rules
recurringRuleSchema.index({ userId: 1, active: 1, nextRunDate: 1 });
// Speeds up the check made before a category is deleted
recurringRuleSchema.index({ userId: 1, categoryId: 1 });

// After any change of a rule, the rules are looked at again (processDueRules). Here and not in the services, so no change can
// forget it. A run moves its rules too: the next request then sees whether something is left to do.
recurringRuleSchema.post(["save", "insertMany", /^(update|delete|findOneAnd)/], () => checkedRules.clear());

// ended tells the client that the rule has passed its end date and will not run again
const addEnded = (ret) => {
  ret.ended = Boolean(ret.endDate && ret.nextRunDate > ret.endDate);
};
recurringRuleSchema.set("toJSON", publicJson({ categoryId: "category" }, addEnded));

export default mongoose.model("RecurringRule", recurringRuleSchema);
