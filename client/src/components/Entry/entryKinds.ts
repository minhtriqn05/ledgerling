import type { Category, Transaction } from '../../api/types.ts';
import { moneyDirection } from '../../utils/moneyDirection.ts';

// The eight things that somebody writes down: money spent or earned, money that is set aside or taken back, and the four of a debt
export type DebtEntry = 'borrow' | 'lend' | 'repay' | 'collect';
export type EntryKind = 'expense' | 'income' | 'deposit' | 'withdraw' | DebtEntry;
export type EntryGroup = 'expense' | 'income' | 'saving' | 'debt';

const GROUPS: Record<EntryKind, EntryGroup> = {
  expense: 'expense',
  income: 'income',
  deposit: 'saving',
  withdraw: 'saving',
  borrow: 'debt',
  lend: 'debt',
  repay: 'debt',
  collect: 'debt',
};
export const groupOf = (kind: EntryKind) => GROUPS[kind];

// The switch on top of the sheet: each group opens with its first kind
export const FIRST_KINDS: Record<EntryGroup, EntryKind> = { expense: 'expense', income: 'income', saving: 'deposit', debt: 'borrow' };
export const SAVING_KINDS = ['deposit', 'withdraw'] as const;
export const DEBT_ENTRIES: DebtEntry[] = ['borrow', 'lend', 'repay', 'collect'];

// With these there is more to use afterwards, with the others less
const MONEY_IN: EntryKind[] = ['income', 'withdraw', 'borrow', 'collect'];
export const isMoneyIn = (kind: EntryKind) => MONEY_IN.includes(kind);

export const isPayment = (kind: EntryKind): kind is 'repay' | 'collect' => kind === 'repay' || kind === 'collect';
export const isLoan = (kind: EntryKind): kind is 'borrow' | 'lend' => kind === 'borrow' || kind === 'lend';
export const isUsual = (kind: EntryKind): kind is 'expense' | 'income' => kind === 'expense' || kind === 'income';

// Only an income, an expense and a debt transaction can be edited. A savings line cannot.
export const kindOfTransaction = ({ type, debtKind }: Transaction): EntryKind => (type === 'debt' ? (debtKind as DebtEntry) : type);

export const isOfKind = (category: Pick<Category, 'type' | 'debtKind'>, kind: EntryKind) =>
  isUsual(kind) ? category.type === kind : category.debtKind === kind;

// What a transaction has added to a wallet: below 0 when money went out
export const effectOf = (transaction: Transaction | null | undefined) =>
  transaction ? (moneyDirection(transaction) === 'in' ? 1 : -1) * Math.abs(transaction.amount) : 0;
