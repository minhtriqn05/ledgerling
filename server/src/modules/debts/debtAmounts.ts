import type { Types } from "mongoose";
import { fail } from "../../core/errors.ts";
import { vietnamDay } from "../../core/time/month.ts";
import { OLDEST_FIRST } from "../ledger/books.ts";
import Transaction, { type TransactionDocument } from "../transactions/Transaction.ts";
import Debt, { type DebtDocument } from "./Debt.ts";
import { opensDebt } from "./debtKinds.ts";

// The numbers of a debt, worked out from its transactions, oldest first:
//   principal = the amount of the opening, paid = the sum of the payments, remaining = principal - paid
// and what must stay true between them.

// Filtering by userId as well means another user's debt looks like it does not exist (404)
export type Id = Types.ObjectId | string;
export async function findOwnedDebt(userId: string, id: Id): Promise<DebtDocument> {
  const debt = await Debt.findOne({ _id: id, userId });
  if (!debt) throw fail("DEBT_NOT_FOUND", "Debt not found");
  return debt;
}

export const transactionsOf = (userId: string, debtId: Id) => Transaction.find({ userId, debtId }).sort(OLDEST_FIRST);

export function amountsFrom(transactions: TransactionDocument[]) {
  const opening = transactions.find(({ debtKind }) => opensDebt(debtKind)) ?? null;
  const payments = transactions.filter(({ debtKind }) => !opensDebt(debtKind));
  const principal = opening?.amount ?? 0;
  const paid = payments.reduce((sum, { amount }) => sum + amount, 0);
  return { opening, payments, principal, paid, remaining: principal - paid };
}
export type Amounts = ReturnType<typeof amountsFrom>;

// except: the payment that is being edited, so its old amount does not count
export async function amountsOf(userId: string, debtId: Id, except?: TransactionDocument): Promise<Amounts> {
  const transactions = await transactionsOf(userId, debtId);
  return amountsFrom(transactions.filter(({ _id }) => !except?._id.equals(_id)));
}

export const dueTooEarly = () => fail("DUE_BEFORE_DATE", "The due date cannot be before the day of the debt");
export const paymentTooEarly = () => fail("PAYMENT_BEFORE_DEBT", "A payment cannot be dated before the day of its debt");

// When the opening of a debt changes, on the debt itself or on its transaction: the amount covers what was already paid, the
// debt is due on or after its day, and no payment is before that day. amount and date: undefined when they stay.
export function checkOpening(debt: DebtDocument, { opening, paid, payments }: Amounts, { amount, date }: { amount?: number; date?: Date }) {
  if (amount !== undefined && amount < paid) throw fail("DEBT_BELOW_PAID", "The amount cannot be less than what was already paid");
  const day = vietnamDay(date ?? opening!.date);
  if (debt.dueDate && vietnamDay(debt.dueDate) < day) throw dueTooEarly();
  if (payments[0] && vietnamDay(payments[0].date) < day) throw paymentTooEarly(); // the oldest one comes first
}
