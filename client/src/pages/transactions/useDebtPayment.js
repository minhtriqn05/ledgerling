import { useTranslation } from 'react-i18next';
import { getDebts } from '../../api/debts.js';
import { useLoad } from '../../hooks/useLoad.js';
import { DEBT_KIND_OF_PAYMENT } from '../../utils/debts.js';
import { formatDate, formatVnd } from '../../utils/format.js';
import { toDateInput } from '../../utils/vnDate.js';

// The part of the transaction form that is only there for a payment of a debt: which debts it can pay back, and how much.
// category and debtId are what is chosen in the form, transaction is the one that is edited (null for a new one).
// - kind: 'repay' (Trả nợ) or 'collect' (Thu nợ), undefined while the chosen category is no payment.
// - debts: the ones that can be chosen; loading, error and reload are those of their list.
// - max: the most this payment can be, null while no debt is chosen.
// - problem(amount, date): what is wrong with the payment, '' when nothing is.
export function useDebtPayment({ transaction, category, debtId }) {
  const { t } = useTranslation();
  // The debts a payment can pay back. Without them the form still adds every other transaction.
  const { data, loading, error, reload } = useLoad(getDebts, []);

  // Not every debt category pays something back: Đi vay and Cho vay open a debt
  const debtKind = DEBT_KIND_OF_PAYMENT[category?.debtKind];
  const kind = debtKind && category.debtKind;

  // The open debts this payment can pay back, and the debt of the transaction itself even when it is settled now
  const ownDebtId = transaction?.debt?._id;
  const debts = (data ?? []).filter((debt) => debt.kind === debtKind && (debt.status === 'open' || debt._id === ownDebtId));
  const chosen = debts.find((debt) => debt._id === debtId);
  // What this payment may be at most: what is left, plus its own old amount when it is the same debt
  const max = chosen ? chosen.remaining + (chosen._id === ownDebtId ? transaction.amount : 0) : null;

  function problem(amount, date) {
    if (kind && !debtId) return t('transactions.debt.choose');
    // No payment, or a list of debts that is not there (yet): then only the server can check it
    if (!chosen) return '';
    if (amount > max) return t('transactions.debt.tooMuch', { amount: formatVnd(max) });
    if (date && date < toDateInput(chosen.date)) return t('transactions.debt.tooEarly', { date: formatDate(chosen.date) });
    return '';
  }

  return { kind, debts, loading, error, reload, max, problem };
}
