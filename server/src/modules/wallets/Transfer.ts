import mongoose, { type HydratedDocumentFromSchema, type InferSchemaType } from "mongoose";
import { publicJson } from "../../core/db/modelJson.ts";
import { versioned } from "../../core/db/version.ts";

const ObjectId = mongoose.Schema.Types.ObjectId;

// Money moved between two wallets of one user. It is not a Transaction on purpose: it is neither income nor expense, so no
// budget and no report can ever count it (modules/ledger/lines.ts).
const transferSchema = new mongoose.Schema(
  {
    // Owner of the transfer; always taken from the token, never from the request body
    userId: { type: ObjectId, ref: "User", required: true },
    fromWalletId: { type: ObjectId, ref: "Wallet", required: true },
    toWalletId: { type: ObjectId, ref: "Wallet", required: true },
    // In VND
    amount: { type: Number, required: true, min: [0.000001, "Amount must be greater than 0"] },
    note: { type: String, default: "", trim: true, maxlength: 200 },
    date: { type: Date, default: Date.now },
  },
  { timestamps: true, ...versioned }
);

// The history, newest first, and the months of the ledger
transferSchema.index({ userId: 1, date: -1 });
// The history of one wallet, and the check made before a wallet is deleted
transferSchema.index({ userId: 1, fromWalletId: 1 });
transferSchema.index({ userId: 1, toWalletId: 1 });

transferSchema.set("toJSON", publicJson({ fromWalletId: "from", toWalletId: "to" }));

export type TransferDoc = InferSchemaType<typeof transferSchema>;
export type TransferDocument = HydratedDocumentFromSchema<typeof transferSchema>;
export default mongoose.model("Transfer", transferSchema);
