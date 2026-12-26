import { fail } from "../../core/errors.ts";
import { VND } from "../../core/money/currency.ts";
import { vietnamDay } from "../../core/time/month.ts";
import { categoryNotAllowed, findOwnedCategory } from "../categories/categoryService.ts";
import Transaction, { type TransactionDocument } from "../transactions/Transaction.ts";
import type { TransactionChanges } from "../transactions/transactionSchema.ts";
import Debt from "./Debt.ts";
import { amountsOf, checkOpening, findOwnedDebt, paymentTooEarly, type Id } from "./debtAmounts.ts";
import { PAYMENT_KIND_OF, opensDebt, type DebtKind } from "./debtKinds.ts";

// The rules of the transactions of a debt: what the routes of the transactions ask before they save, change or delete one.

const debtInVnd = () => fail("CURRENCY_INVALID", "A debt is always in VND");
export const noDebtHere = () => fail("VALIDATION_ERROR", "Only a debt payment can name a debt");

interface Payment {
  debtId: Id;
  debtKind: DebtKind;
  amount: number;
  date: Date;
}

// The debt must be the user's and of the kind the payment pays back (Trả nợ pays a debt the user borrowed, Thu nợ one the
// user lent), the amount cannot be more than what remains, and the date cannot be before the day of the debt.
// except: the payment being edited, whose old amount is not counted.
async function checkPayment(userId: string, { debtId, debtKind, amount, date }: Payment, except?: TransactionDocument) {
  const debt = await findOwnedDebt(userId, debtId);
  if (PAYMENT_KIND_OF[debt.kind] !== debtKind) throw fail("DEBT_KIND_MISMATCH", "This category cannot pay back this debt");
  const { opening, remaining } = await amountsOf(userId, debt._id, except);
  if (amount > remaining) throw fail("PAYMENT_TOO_MUCH", "The amount is more than what is left of this debt");
  if (opening && vietnamDay(date) < vietnamDay(opening.date)) throw paymentTooEarly();
}

// What a new transaction with a debt category gets on top of the usual fields, once it is checked. Trả nợ / Thu nợ (repay,
// collect) need the debt they pay back; Đi vay / Cho vay open one, which is done with POST /debts (a debt needs a person).
export async function newPaymentFields(
  userId: string,
  { debtKind }: { debtKind?: DebtKind | null },
  { debtId, amount, currency = VND, date = new Date() }: { debtId?: string; amount: number; currency?: string; date?: Date }
) {
  if (!debtKind || opensDebt(debtKind)) throw categoryNotAllowed("A new loan or debt is created in Debts");
  if (!debtId) throw fail("DEBT_REQUIRED", "Choose the debt this payment is for");
  if (currency !== VND) throw debtInVnd();
  await checkPayment(userId, { debtId, debtKind, amount, date });
  return { debtKind, debtId, currency };
}

// An edit of a debt transaction. It stays a transaction of its debt kind (a Trả nợ can move to another Trả nợ category,
// never to an expense). The opening of a debt keeps to its payments and its due date; a payment cannot pay more than what is
// left or be before the day of its debt.
export async function checkDebtChanges(userId: string, transaction: TransactionDocument, changes: TransactionChanges) {
  if (changes.currency !== undefined && changes.currency !== VND) throw debtInVnd();
  if (changes.categoryId !== undefined) {
    const { debtKind } = await findOwnedCategory(userId, changes.categoryId);
    if (debtKind !== transaction.debtKind) throw categoryNotAllowed("This category cannot be used for this transaction");
  }

  if (opensDebt(transaction.debtKind)) {
    if (changes.debtId !== undefined) throw noDebtHere();
    const debt = await findOwnedDebt(userId, transaction.debtId!);
    checkOpening(debt, await amountsOf(userId, debt._id), changes);
    // Whoever has the debt open sees another amount or day now (debtService.updateDebt)
    debt.markModified("person");
    await debt.save();
  } else if (changes.amount !== undefined || changes.date !== undefined || changes.debtId !== undefined) {
    const { amount = transaction.amount, date = transaction.date, debtId = transaction.debtId! } = changes;
    await checkPayment(userId, { debtId, debtKind: transaction.debtKind as DebtKind, amount, date }, transaction);
  }
}

// These transactions are about to be deleted: an opening goes together with its debt, and only when every payment of that debt
// goes too (otherwise the payments would belong to nothing).
export async function closeDebts(userId: string, transactions: Pick<TransactionDocument, "_id" | "debtKind" | "debtId">[]) {
  const debtIds = transactions.flatMap(({ debtKind, debtId }) => (opensDebt(debtKind) && debtId ? [debtId] : []));
  if (debtIds.length === 0) return;
  const leaving = transactions.map(({ _id }) => _id);
  if (await Transaction.exists({ userId, debtId: { $in: debtIds }, _id: { $nin: leaving } })) {
    throw fail("DEBT_HAS_PAYMENTS", "Delete the payments of this debt first, or delete the whole debt in Debts");
  }
  await Debt.deleteMany({ userId, _id: { $in: debtIds } });
}
