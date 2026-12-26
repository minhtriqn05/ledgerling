import mongoose from "mongoose";
import { DEBT_KINDS } from "../utils/debtKinds.js";

const transactionSchema = new mongoose.Schema(
  {
    // Owner of the transaction; always taken from the token, never from the request body
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true, index: true },
    // The service sets it on every new transaction. It is not "required" here, because a transaction saved before wallets
    // existed has none and must still save when it is edited: such a transaction counts in the user's default wallet.
    walletId: { type: mongoose.Schema.Types.ObjectId, ref: "Wallet" },
    // Copied from the category by the service, never read from the request body. A debt transaction (type "debt") moves
    // money in its wallet but is neither income nor expense, so no total, budget or report counts it.
    type: { type: String, required: true, enum: ["income", "expense", "debt"] },
    // In VND. Always greater than 0, except a savings line that takes money back out of a goal (negative, see goalId).
    amount: {
      type: Number,
      required: true,
      validate: {
        validator(value) {
          return this.goalId ? value !== 0 : value > 0;
        },
        message: "Amount must be greater than 0",
      },
    },
    // ISO 4217 code like VND or USD
    currency: { type: String, default: "VND", match: /^[A-Z]{3}$/ },
    note: { type: String, default: "", trim: true, maxlength: 200 },
    date: { type: Date, default: Date.now },
    // Lower case, at most 5, each 1-20 of a-z 0-9 - (checked by the request validation)
    tags: { type: [String], default: [] },
    // Only on transactions created by a recurring rule. Stays after the rule is deleted.
    // Never read from a request body: only processDueRules sets it.
    recurringRuleId: { type: mongoose.Schema.Types.ObjectId, ref: "RecurringRule" },
    // Only on a debt transaction: copied from its category (utils/debtKinds.js), it says which way the money goes
    debtKind: { type: String, enum: DEBT_KINDS },
    // Only on a debt transaction: the debt it opens (borrow, lend) or pays back (repay, collect)
    debtId: { type: mongoose.Schema.Types.ObjectId, ref: "Debt" },
    // Only on a savings line, an expense that the savings routes create: money set aside for this goal (amount > 0) or
    // taken back from it (amount < 0). It counts in the expenses but stays in the wallet (see walletService.js).
    goalId: { type: mongoose.Schema.Types.ObjectId, ref: "Goal" },
  },
  // Adds createdAt and updatedAt
  { timestamps: true }
);

// Speeds up the monthly list: filter by user and month, newest first
transactionSchema.index({ userId: 1, date: -1 });
// The category filter of the list, newest first
transactionSchema.index({ userId: 1, categoryId: 1, date: -1 });
// The wallet filter of the list, newest first
transactionSchema.index({ userId: 1, walletId: 1, date: -1 });
// Speeds up the tag filter and the tag list (one entry per tag of each transaction)
transactionSchema.index({ userId: 1, tags: 1 });
// The Admin page: transactions added per day and the users active in the last 7 days
transactionSchema.index({ createdAt: 1 });
// A rule never creates two transactions for the same date, even when requests run at the same time.
// Partial: transactions without a rule are not in this index, so they can share a date.
transactionSchema.index(
  { recurringRuleId: 1, date: 1 },
  { unique: true, partialFilterExpression: { recurringRuleId: { $exists: true } } }
);
// The amounts of each debt (its opening and its payments). Partial: only debt transactions are in it.
transactionSchema.index({ userId: 1, debtId: 1 }, { partialFilterExpression: { debtId: { $exists: true } } });
// The saved amount of each goal and of each wallet. Partial: only savings lines are in it.
transactionSchema.index({ userId: 1, goalId: 1 }, { partialFilterExpression: { goalId: { $exists: true } } });

// userId and __v are internal. categoryId, walletId, debtId and goalId are populated, so they are returned as
// "category", "wallet", "debt" and "goal".
transactionSchema.set("toJSON", {
  transform: (_doc, ret) => {
    ret.category = ret.categoryId;
    ret.wallet = ret.walletId;
    if (ret.debtId !== undefined) ret.debt = ret.debtId;
    if (ret.goalId !== undefined) ret.goal = ret.goalId;
    delete ret.categoryId;
    delete ret.walletId;
    delete ret.debtId;
    delete ret.goalId;
    delete ret.userId;
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model("Transaction", transactionSchema);
