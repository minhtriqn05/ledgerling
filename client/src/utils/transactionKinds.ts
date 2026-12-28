// The kinds of transaction that the lists show in their own way (docs/api-plan.md, "Transactions"):
// - a debt transaction (type 'debt'): it opens a debt (borrow, lend) or pays one back (repay, collect). It moves money in
//   its wallet but is neither income nor expense, and it carries the label "Vay nợ".
// - a savings line: an expense with a `goal`, made when money is set aside for a savings goal. It counts in the expenses
//   but stays in its wallet, and it carries the label "Tiết kiệm". A negative one took money back from the goal.
import type { Transaction } from '../api/types.ts';
import { formatForeign, formatSignedVnd } from './format.ts';
import { moneyDirection, type Money } from './moneyDirection.ts';

// What these look at. A transaction in the history of a debt has the rest in another shape.
type Kind = Pick<Transaction, 'type' | 'debtKind'>;

export const isDebtTransaction = (transaction: Kind) => transaction.type === 'debt';

export const isSavingLine = (transaction: { goal?: unknown }) => Boolean(transaction.goal);

// The opening of a debt (borrow, lend), as opposed to a payment of it (repay, collect)
export const isDebtOpening = ({ type, debtKind }: Kind) => type === 'debt' && (debtKind === 'borrow' || debtKind === 'lend');

// The color of an amount: 'income' (money in) or 'expense' (money out)
export const amountTone = (transaction: Money): 'income' | 'expense' => (moneyDirection(transaction) === 'in' ? 'income' : 'expense');

// The amount with its sign: "+5.000.000đ" for money in, "−200.000đ" for money out. One in another currency ("−10 USD") is in
// no total of the app, so it must not look like VND.
export function formatTransactionAmount(transaction: Money & { currency?: string }) {
  const { currency = 'VND' } = transaction;
  const amount = Math.abs(transaction.amount);
  const tone = amountTone(transaction);
  if (currency === 'VND') return formatSignedVnd(amount, tone);
  return `${tone === 'income' ? '+' : '−'}${formatForeign(amount, currency)}`;
}
