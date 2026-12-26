import mongoose, { type HydratedDocumentFromSchema, type InferSchemaType } from "mongoose";
import { publicJson } from "../../core/db/modelJson.ts";
import { versioned } from "../../core/db/version.ts";
import { VND } from "../../core/money/currency.ts";
import { DEBT_KINDS } from "../debts/debtKinds.ts";

const ObjectId = mongoose.Schema.Types.ObjectId;

const transactionSchema = new mongoose.Schema(
  {
    // Owner of the transaction; always taken from the token, never from the request body
    userId: { type: ObjectId, ref: "User", required: true },
    categoryId: { type: ObjectId, ref: "Category", required: true },
    // The service sets it on every new transaction. It is not "required" here, because a transaction saved before wallets
    // existed has none and must still save when it is edited: such a transaction counts in the user's default wallet.
    walletId: { type: ObjectId, ref: "Wallet" },
    // Copied from the category by the service, never read from the request body. A debt transaction (type "debt") moves
    // money in its wallet but is neither income nor expense, so no total, budget or report counts it.
    type: { type: String, required: true, enum: ["income", "expense", "debt"] },
    // In VND. Always greater than 0, except a savings line that takes money back out of a goal (negative, see goalId).
    amount: {
      type: Number,
      required: true,
      validate: {
        validator(this: { goalId?: unknown }, value: number) {
          return this.goalId ? value !== 0 : value > 0;
        },
        message: "Amount must be greater than 0",
      },
    },
    // ISO 4217 code like VND or USD
    currency: { type: String, default: VND, match: /^[A-Z]{3}$/ },
    note: { type: String, default: "", trim: true, maxlength: 200 },
    date: { type: Date, default: Date.now },
    // Lower case, at most 5, each 1-20 of a-z 0-9 - (checked by the request validation)
    tags: { type: [String], default: [] },
    // Only on transactions created by a recurring rule. Stays after the rule is deleted.
    // Never read from a request body: only processDueRules sets it.
    recurringRuleId: { type: ObjectId, ref: "RecurringRule" },
    // Only on a debt transaction: copied from its category (debts/debtKinds.ts), it says which way the money goes
    debtKind: { type: String, enum: DEBT_KINDS },
    // Only on a debt transaction: the debt it opens (borrow, lend) or pays back (repay, collect)
    debtId: { type: ObjectId, ref: "Debt" },
    // Only on a savings line, an expense that the savings routes create: money set aside for this goal (amount > 0) or
    // taken back from it (amount < 0). It counts in the expenses but stays in the wallet (ledger/lines.ts).
    goalId: { type: ObjectId, ref: "Goal" },
    // The name the app gave it before it was sent. A device without internet can send it days later, and twice when the answer
    // got lost: an Idempotency-Key is forgotten by then, this is not.
    clientId: { type: String },
  },
  { timestamps: true, ...versioned }
);

// The list, newest first, in exactly its order: a page of it is read without sorting anything, however long it is. Also the
// months of the ledger.
transactionSchema.index({ userId: 1, date: -1, createdAt: -1, _id: -1 });
// The category filter of the list, newest first; also whether a category is in use
transactionSchema.index({ userId: 1, categoryId: 1, date: -1 });
// The wallet filter of the list, newest first; also whether a wallet is in use
transactionSchema.index({ userId: 1, walletId: 1, date: -1 });
// The tag filter and the tag list (one entry per tag of each transaction)
transactionSchema.index({ userId: 1, tags: 1 });
// The Admin page: transactions added per day and the users active in the last 7 days
transactionSchema.index({ createdAt: 1 });
// A rule never creates two transactions for the same date, even when requests run at the same time.
// Partial: transactions without a rule are not in this index, so they can share a date.
transactionSchema.index({ recurringRuleId: 1, date: 1 }, { unique: true, partialFilterExpression: { recurringRuleId: { $exists: true } } });
// The amounts of each debt (its opening and its payments). Partial: only debt transactions are in it.
transactionSchema.index({ userId: 1, debtId: 1 }, { partialFilterExpression: { debtId: { $exists: true } } });
// The lines of each savings goal. Partial: only savings lines are in it.
transactionSchema.index({ userId: 1, goalId: 1 }, { partialFilterExpression: { goalId: { $exists: true } } });

// The same transaction is never saved twice. Partial: most have no name from the app.
transactionSchema.index({ userId: 1, clientId: 1 }, { unique: true, partialFilterExpression: { clientId: { $exists: true } } });

transactionSchema.set("toJSON", publicJson({ categoryId: "category", walletId: "wallet", debtId: "debt", goalId: "goal" }));

export type TransactionDoc = InferSchemaType<typeof transactionSchema>;
export type TransactionDocument = HydratedDocumentFromSchema<typeof transactionSchema>;
export default mongoose.model("Transaction", transactionSchema);
