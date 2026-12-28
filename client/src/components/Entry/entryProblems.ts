import type { TFunction } from 'i18next';
import type { Debt, Transaction } from '../../api/types.ts';
import { formatDate, formatVnd } from '../../utils/format.ts';
import { toDateInput } from '../../utils/vnDate.ts';
import type { WalletChoice } from './entryDefaults.ts';
import { isLoan, isPayment, isUsual } from './entryKinds.ts';
import type { EntryFields } from './useEntryFields.ts';

export interface Limits {
  debt?: Debt;
  wallet?: WalletChoice;
  own?: Transaction;
}

// The most a payment can be: what is left of the debt, and what this payment itself was before
export const mostOf = ({ debt, own }: Limits) => (debt ? debt.remaining + (own?.debt?._id === debt._id ? own.amount : 0) : Infinity);

// An amount that cannot be saved, or ''. It is said while somebody types, not only when they try to save.
export function tooMuch(t: TFunction, { kind, amount }: EntryFields, { debt, wallet, own }: Limits) {
  const value = Number(amount);
  if (isPayment(kind) && debt && value > mostOf({ debt, own })) {
    return t('entry.tooMuch.debt', { person: debt.person, amount: formatVnd(mostOf({ debt, own })) });
  }
  const limit = wallet?.limit;
  if (limit === undefined || value <= limit) return '';
  if (kind === 'withdraw') return t('entry.tooMuch.goal', { amount: formatVnd(limit), wallet: wallet!.name });
  return t('entry.tooMuch.wallet', { amount: formatVnd(limit), wallet: wallet!.name });
}

function dayProblem(t: TFunction, { kind, date }: EntryFields, debt?: Debt) {
  const isEarly = isPayment(kind) && debt && date < toDateInput(debt.date);
  return isEarly ? t('transactions.debt.tooEarly', { date: formatDate(debt.date) }) : '';
}

// What is wrong, by the names of the fields (components/Form/Form.tsx)
export function problemsOf(t: TFunction, fields: EntryFields, limits: Limits) {
  const { kind, amount, categoryId, debtId, goalId, person, dueDate, date, interest, interestCategoryId } = fields;
  return {
    amount: Number(amount) ? tooMuch(t, fields, limits) : t('form.enterAmount'),
    categoryId: isUsual(kind) && !categoryId ? t('form.chooseCategory') : '',
    debtId: isPayment(kind) && !debtId ? t('transactions.debt.choose') : '',
    goalId: (kind === 'deposit' || kind === 'withdraw') && !goalId ? t('goals.chooseGoal') : '',
    person: isLoan(kind) && !limits.own && !person.trim() ? t(`debts.form.enterPerson.${kind}`) : '',
    // The same format, so comparing the strings compares the days
    dueDate: isLoan(kind) && dueDate && dueDate < date ? t('errors.DUE_BEFORE_DATE') : '',
    date: dayProblem(t, fields, limits.debt),
    interest: isPayment(kind) && Number(interest) && !interestCategoryId ? t('debts.payment.chooseInterestCategory') : '',
  };
}
