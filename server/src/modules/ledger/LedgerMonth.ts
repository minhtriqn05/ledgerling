import mongoose from "mongoose";
import type { MonthSums } from "./sums.ts";

// The sums of one month of a user in one currency (sums.ts), made again by every write that touches the month. They are kept
// so that a page never has to add up thousands of transactions; thrown away, they come back exactly the same (ledger.ts).
// The ids are text here, like in the sums: both ways of making them give the same thing.
export interface LedgerMonthDoc extends MonthSums {
  userId: mongoose.Types.ObjectId;
  // "2026-10", in Vietnam time
  month: string;
  currency: string;
}

const money = { type: Number, default: 0 };
const part = (fields: mongoose.SchemaDefinition) => [new mongoose.Schema(fields, { _id: false })];

const ledgerMonthSchema = new mongoose.Schema<LedgerMonthDoc>({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  month: { type: String, required: true },
  currency: { type: String, required: true },
  count: money,
  totals: { income: money, expense: money, saving: money },
  // walletId null: from before wallets existed, it counts in the default wallet
  wallets: part({ walletId: String, income: money, expense: money, debtIn: money, debtOut: money, transfersIn: money, transfersOut: money }),
  categories: part({ categoryId: String, income: money, expense: money, spentOn: money, paidOnce: money }),
  days: part({ day: String, income: money, expense: money, saving: money }),
  tags: part({ tag: String, expense: money, count: money }),
});

// One document per month and currency. All the pages find it with the user first, then the months.
ledgerMonthSchema.index({ userId: 1, month: 1, currency: 1 }, { unique: true });

export default mongoose.model("LedgerMonth", ledgerMonthSchema);
