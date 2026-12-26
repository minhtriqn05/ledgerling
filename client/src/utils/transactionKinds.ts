// The kinds of transaction that the lists show in their own way (docs/api-plan.md, "Transactions"):
// - a debt transaction (type 'debt'): it opens a debt (borrow, lend) or pays one back (repay, collect). It moves money in
//   its wallet but is neither income nor expense, and it carries the label "Vay nợ".
// - a savings line: an expense with a `goal`, made when money is set aside for a savings goal. It counts in the expenses
//   but stays in its wallet, and it carries the label "Tiết kiệm". A negative one took money back from the goal.
import type { TFunction } from 'i18next';
import type { Transaction } from '../api/types.ts';
import { formatForeign, formatSignedVnd } from './format.ts';

// The debt kinds that bring money into the wallet; the two others (lend, repay) take it out
// What these look at. A transaction in the history of a debt has the rest in another shape.
type Kind = Pick<Transaction, 'type' | 'debtKind'>;
type Money = Kind & Pick<Transaction, 'amount'>;
type Named = { category: { name: string }; goal?: unknown };

const MONEY_IN_KINDS: (string | undefined)[] = ['borrow', 'collect'];

export const isDebtTransaction = (transaction: Kind) => transaction.type === 'debt';

export const isSavingLine = (transaction: { goal?: unknown }) => Boolean(transaction.goal);

// The opening of a debt (borrow, lend), as opposed to a payment of it (repay, collect)
export const isDebtOpening = ({ type, debtKind }: Kind) => type === 'debt' && (debtKind === 'borrow' || debtKind === 'lend');

// Which way the money of a transaction goes for its wallet: 'in' or 'out'
export function moneyDirection(transaction: Money) {
  if (transaction.type === 'debt') return MONEY_IN_KINDS.includes(transaction.debtKind) ? 'in' : 'out';
  if (transaction.type === 'income') return 'in';
  // An expense. A savings line that took money back (negative) gives it back to the money that can be used.
  return transaction.amount < 0 ? 'in' : 'out';
}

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

// The name a transaction shows for its category. A savings line is in the hidden savings category: it shows the
// "Tiết kiệm" label of the app in the language on screen, whatever name the category got. t: from useTranslation().
export function categoryName(t: TFunction, transaction: Named) {
  return transaction.goal ? t('transactions.label.saving') : transaction.category.name;
}

// The title of a row: the note, else for a debt transaction its category and person ("Trả nợ · Anh Nam"), else the
// name of the category
export function transactionTitle(t: TFunction, transaction: Named & { note?: string; debt?: { person?: string } }) {
  if (transaction.note) return transaction.note;
  if (transaction.debt?.person) return `${transaction.category.name} · ${transaction.debt.person}`;
  return categoryName(t, transaction);
}
