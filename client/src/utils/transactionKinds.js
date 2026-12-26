// The kinds of transaction that the lists show in their own way (docs/api-plan.md, "Transactions"):
// - a debt transaction (type 'debt'): it opens a debt (borrow, lend) or pays one back (repay, collect). It moves money in
//   its wallet but is neither income nor expense, and it carries the label "Vay nợ".
// - a savings line: an expense with a `goal`, made when money is set aside for a savings goal. It counts in the expenses
//   but stays in its wallet, and it carries the label "Tiết kiệm". A negative one took money back from the goal.
import { formatSignedVnd } from './format.js';

// The debt kinds that bring money into the wallet; the two others (lend, repay) take it out
const MONEY_IN_KINDS = ['borrow', 'collect'];

export const isDebtTransaction = (transaction) => transaction.type === 'debt';

export const isSavingLine = (transaction) => Boolean(transaction.goal);

// The opening of a debt (borrow, lend), as opposed to a payment of it (repay, collect)
export const isDebtOpening = (transaction) => transaction.type === 'debt' && ['borrow', 'lend'].includes(transaction.debtKind);

// Which way the money of a transaction goes for its wallet: 'in' or 'out'
export function moneyDirection(transaction) {
  if (transaction.type === 'debt') return MONEY_IN_KINDS.includes(transaction.debtKind) ? 'in' : 'out';
  if (transaction.type === 'income') return 'in';
  // An expense. A savings line that took money back (negative) gives it back to the money that can be used.
  return transaction.amount < 0 ? 'in' : 'out';
}

// The color of an amount: 'income' (money in) or 'expense' (money out)
export const amountTone = (transaction) => (moneyDirection(transaction) === 'in' ? 'income' : 'expense');

// The amount with its sign: "+5.000.000đ" for money in, "−200.000đ" for money out
export function formatTransactionAmount(transaction) {
  return formatSignedVnd(Math.abs(transaction.amount), amountTone(transaction));
}

// The name a transaction shows for its category. A savings line is in the hidden savings category: it shows the
// "Tiết kiệm" label of the app in the language on screen, whatever name the category got. t: from useTranslation().
export function categoryName(t, transaction) {
  return transaction.goal ? t('transactions.label.saving') : transaction.category.name;
}

// The title of a row: the note, else for a debt transaction its category and person ("Trả nợ · Anh Nam"), else the
// name of the category
export function transactionTitle(t, transaction) {
  if (transaction.note) return transaction.note;
  if (transaction.debt?.person) return `${transaction.category.name} · ${transaction.debt.person}`;
  return categoryName(t, transaction);
}
