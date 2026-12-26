import { z } from "zod";
import { say } from "../../core/errors.ts";
import { amount, changes, dayOrNone, id, locked, moment, name, note, oneOf } from "../../core/fields.ts";
import { document, idField } from "../../core/http/answers.ts";
import { withId } from "../../core/http/params.ts";
import { CategorySummary } from "../categories/categorySchema.ts";
import { Transaction } from "../transactions/transactionSchema.ts";
import { WalletSummary } from "../wallets/walletSchema.ts";
import { DEBT_KINDS, OPENING_KINDS } from "./debtKinds.ts";

const kind = oneOf(OPENING_KINDS, say("DEBT_KIND_INVALID", "Kind must be borrow or lend")).meta({
  description: "borrow = I owe the person (Đi vay), lend = the person owes me (Cho vay)",
  example: "borrow",
});
const status = oneOf(["open", "settled"], say("STATUS_INVALID", "Status must be open or settled")).meta({
  description: "settled once nothing remains",
  example: "open",
});

const fields = {
  person: name(60).meta({ description: "Who lent me the money, or who I lent it to", example: "Anh Nam" }),
  amount: amount.meta({ description: "In whole VND", example: 5000000 }),
  dueDate: dayOrNone("Due date").meta({ description: "The last day to pay it back, on or after the day of the debt. null: none.", example: "2027-03-01" }),
  walletId: id("Wallet").meta({ description: "The wallet the money comes into (borrow) or leaves (lend). Left out: the default wallet." }),
  categoryId: id("Category").meta({ description: "One of my debt categories of this kind. Left out: Đi vay or Cho vay." }),
  date: moment,
  note: note.meta({ example: "Sửa xe" }),
};

export const newDebt = z.object({
  kind,
  ...fields,
  dueDate: fields.dueDate.optional(),
  walletId: fields.walletId.optional(),
  categoryId: fields.categoryId.optional(),
  date: fields.date.optional(),
  note: fields.note.optional(),
});

// The kind is locked: the payments of a debt depend on it
export const debtChanges = changes({
  kind: locked(say("TYPE_LOCKED", "Type cannot be changed")),
  person: fields.person.optional(),
  amount: fields.amount.optional(),
  dueDate: fields.dueDate.optional(),
  walletId: fields.walletId.optional(),
  categoryId: fields.categoryId.optional(),
  date: fields.date.optional(),
  note: fields.note.optional(),
});

export const whichDebts = z.object({ status: status.optional(), kind: kind.optional() });
export const debtId = withId("DEBT_NOT_FOUND", "Debt not found");

// The categories of a debt also say how they move money
const DebtCategory = CategorySummary.extend({ type: z.literal("debt"), debtKind: z.enum(DEBT_KINDS), system: z.boolean() });
// A line of its history only has the id of the debt: the rest of it stands right above
const HistoryLine = Transaction.extend({ category: DebtCategory, debt: idField });

export const Debt = document({
  kind,
  person: z.string().meta({ example: "Anh Nam" }),
  dueDate: z.iso.datetime().nullable().meta({ description: "Noon Vietnam time of the last day; null means no due date", example: "2027-03-01T05:00:00.000Z" }),
  principal: z.number().meta({ description: "The amount borrowed or lent (the opening transaction)", example: 5000000 }),
  paid: z.number().meta({ description: "Paid back (or collected) so far", example: 2000000 }),
  remaining: z.number().meta({ description: "principal - paid, never below 0", example: 3000000 }),
  status,
  date: z.iso.datetime().meta({ description: "The day of the debt (its opening transaction)", example: "2026-12-01T05:00:00.000Z" }),
  wallet: WalletSummary,
  category: DebtCategory.meta({ description: "The category of the opening transaction (Đi vay, Cho vay, or one of mine of that kind)" }),
  note: z.string().meta({ example: "Sửa xe" }),
  openingId: z.string().meta({ description: "The id of the opening transaction", example: "6720f1b2c3d4e5f601234802" }),
  payments: z.number().int().meta({ description: "How many payments it has", example: 1 }),
  lastPaymentDate: z.iso.datetime().nullable(),
  history: z
    .array(HistoryLine)
    .optional()
    .meta({ description: "Only in GET /debts/{id} (and the answers of POST and PATCH): every transaction of the debt, newest first" }),
}).meta({ id: "Debt" });

export const deletedDebt = z.strictObject({ _id: idField, deletedTransactions: z.number().int().meta({ example: 3 }) });
