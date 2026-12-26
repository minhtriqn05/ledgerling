import { useTranslation } from 'react-i18next';
import type { Category, CategorySummary, Debt, Transaction } from '../../api/types.ts';
import { allDebts } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { DEBT_KIND_OF_PAYMENT } from '../../utils/debts.ts';
import { formatDate, formatVnd } from '../../utils/format.ts';
import { toDateInput } from '../../utils/vnDate.ts';

// The part of the transaction form that is only there for a payment of a debt: which debts it can pay back, and how much.
// category and debtId are what is chosen in the form, transaction is the one that is edited (null for a new one).
// - kind: 'repay' (Trả nợ) or 'collect' (Thu nợ), undefined while the chosen category is no payment.
// - debts: the ones that can be chosen; loading, error and reload are those of their list. debt: the chosen one.
// - max: the most this payment can be, null while no debt is chosen.
// - problemsOf(amount, date): what is wrong with the payment, by the names of the fields (components/Form/Form.tsx).
// The category of the form: the one of an edited transaction is only a summary until the list is there
export type ChosenCategory = CategorySummary & Partial<Pick<Category, 'type' | 'debtKind'>>;
const DEBT_OF: Partial<Record<string, Debt['kind']>> = DEBT_KIND_OF_PAYMENT;

interface PaymentChoice {
  transaction: Transaction | null;
  category: ChosenCategory | null | undefined;
  debtId: string;
}
export type DebtPayment = ReturnType<typeof useDebtPayment>;

export function useDebtPayment({ transaction, category, debtId }: PaymentChoice) {
  const { t } = useTranslation();
  // The debts a payment can pay back. Without them the form still adds every other transaction.
  const { data, loading, error, reload } = useAnswer(allDebts);

  // Not every debt category pays something back: Đi vay and Cho vay open a debt
  const debtKind = DEBT_OF[category?.debtKind ?? ''];
  // Only the two kinds of payment have a kind of debt
  const kind = debtKind && (category!.debtKind as keyof typeof DEBT_KIND_OF_PAYMENT);

  // The open debts this payment can pay back, and the debt of the transaction itself even when it is settled now
  const ownDebtId = transaction?.debt?._id;
  const debts = (data ?? []).filter((debt) => debt.kind === debtKind && (debt.status === 'open' || debt._id === ownDebtId));
  const debt = debts.find(({ _id }) => _id === debtId);
  // What this payment may be at most: what is left, plus its own old amount when it is the same debt
  const max = debt ? debt.remaining + (debtId === ownDebtId ? transaction!.amount : 0) : null;

  function problemsOf(amount: number, date: string): Partial<Record<string, string>> {
    if (kind && !debtId) return { debtId: t('transactions.debt.choose') };
    // No payment, or a list of debts that is not there (yet): then only the server can check it
    if (!debt) return {};
    const tooEarly = date && date < toDateInput(debt.date);
    return {
      amount: amount > max! ? t('transactions.debt.tooMuch', { amount: formatVnd(max!) }) : '',
      date: tooEarly ? t('transactions.debt.tooEarly', { date: formatDate(debt.date) }) : '',
    };
  }

  return { kind, debts, debt, loading, error, reload, max, problemsOf };
}
