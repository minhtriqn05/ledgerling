import type { Transaction } from '../api/types.ts';

export type Money = Pick<Transaction, 'type' | 'debtKind' | 'amount'>;

// The debt kinds that bring money into the wallet; the two others (lend, repay) take it out
const MONEY_IN_KINDS: (string | undefined)[] = ['borrow', 'collect'];

// Which way the money of a transaction goes for its wallet: 'in' or 'out'. In a file without a single text, because the
// outbox reads it before the texts of the app are there.
export function moneyDirection(transaction: Money) {
  if (transaction.type === 'debt') return MONEY_IN_KINDS.includes(transaction.debtKind) ? 'in' : 'out';
  if (transaction.type === 'income') return 'in';
  // An expense. A savings line that took money back (negative) gives it back to the money that can be used.
  return transaction.amount < 0 ? 'in' : 'out';
}
