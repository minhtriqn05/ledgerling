// Helpers for the debts ("Vay nợ"). A debt comes from GET /api/debts with its numbers worked out by the server:
// principal, paid, remaining and status ('open' | 'settled').
import type { Debt } from '../api/types.ts';
import { daysUntil } from './goals.ts';

// The four kinds of a debt category, in the order the forms list them
export const DEBT_KINDS = ['repay', 'collect', 'borrow', 'lend'] as const;

// In the expense form a debt category pays a debt back (Trả nợ); in the income form it collects one (Thu nợ)
export const PAYMENT_KIND_OF_TYPE = { expense: 'repay', income: 'collect' } as const;

// The kind of debt that each kind of payment pays back: Trả nợ a debt the user borrowed, Thu nợ one the user lent
export const DEBT_KIND_OF_PAYMENT = { repay: 'borrow', collect: 'lend' } as const;

// The payment kind of each kind of debt
export const PAYMENT_KIND_OF_DEBT = { borrow: 'repay', lend: 'collect' } as const;

// Interest is a transaction of its own: paid interest goes to the expense category "Ngân hàng", received interest to the
// income category "Tiền lãi". These are their default names in the 8 languages (server/src/modules/categories/defaultCategories.ts),
// so the payment dialog can choose them first.
export const INTEREST_CATEGORY_NAMES = {
  expense: ['Bank', 'Ngân hàng', 'Banque', 'Banco', '银行', '銀行', '은행'],
  income: ['Interest', 'Tiền lãi', 'Intérêts', 'Zinsen', 'Intereses', '利息', '이자'],
};

// What is still to pay back (the open debts the user borrowed) and to collect (the open ones the user lent)
export function debtTotals(debts: Pick<Debt, 'status' | 'kind' | 'remaining'>[]) {
  const open = debts.filter((debt) => debt.status === 'open');
  const sum = (kind: Debt['kind']) => open.filter((debt) => debt.kind === kind).reduce((total, debt) => total + debt.remaining, 0);
  return { payable: sum('borrow'), receivable: sum('lend') };
}

// The share of a debt that was paid back, in % (0-100), for its progress bar. Rounded down, so 100 always means that
// nothing is left (like the progress of a savings goal).
export function paidShare(debt: Pick<Debt, 'principal' | 'paid'>) {
  if (!debt.principal) return 0;
  return Math.min(100, Math.floor((debt.paid / debt.principal) * 100));
}

// Whole days until the due date (negative once it has passed), or null when the debt has none or is settled
export function daysToDue(debt: Pick<Debt, 'dueDate' | 'status'>, today?: string) {
  if (!debt.dueDate || debt.status === 'settled') return null;
  return daysUntil(debt.dueDate, today);
}
