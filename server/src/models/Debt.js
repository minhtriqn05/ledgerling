import mongoose from "mongoose";
import { OPENING_KINDS } from "../utils/debtKinds.js";

// Money borrowed from someone (kind "borrow", Đi vay) or lent to someone (kind "lend", Cho vay).
// The money itself is in transactions (type "debt"): the one that opened the debt, with its amount, wallet, day and note,
// and the payments that pay it back (Trả nợ / Thu nợ). The amounts of a debt (principal, paid, remaining, status) are
// worked out from them, like the balance of a wallet, so they can never disagree. This document holds the rest.
const debtSchema = new mongoose.Schema(
  {
    // Owner of the debt; always taken from the token, never from the request body
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    // borrow = the user owes the person, lend = the person owes the user. Locked after creation.
    kind: { type: String, required: true, enum: OPENING_KINDS },
    // Who lent the money or who borrowed it
    person: { type: String, required: true, trim: true, maxlength: 60 },
    // Noon Vietnam time of the last day to pay it back; null means no due date
    dueDate: { type: Date, default: null },
  },
  // Adds createdAt and updatedAt
  { timestamps: true }
);

// The list of the user's debts, newest first
debtSchema.index({ userId: 1, createdAt: -1 });

// userId and __v are internal, so they never reach the client
debtSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.userId;
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model("Debt", debtSchema);
