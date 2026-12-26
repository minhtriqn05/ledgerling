import { useTranslation } from 'react-i18next';
import { getDebt } from '../../api/debts.js';
import { deleteTransaction } from '../../api/transactions.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useLoad } from '../../hooks/useLoad.js';
import { formatVnd } from '../../utils/format.js';
import { amountTone, formatTransactionAmount, isDebtOpening } from '../../utils/transactionKinds.js';
import MoneyHistoryDialog from '../../components/MoneyHistoryDialog/MoneyHistoryDialog.jsx';

// Every transaction of one debt, newest first: the payments (with a delete button for one made by mistake) and, at the
// bottom, the transaction that opened it. It loads the debt itself. onChanged() runs after a payment was deleted.
export default function DebtHistoryDialog({ debt, onChanged, onClose }) {
  const { t } = useTranslation();
  const toast = useToast();
  const state = useLoad(() => getDebt(debt._id), [debt._id]);
  const full = state.data;

  // What opened the debt has no delete button: it goes only together with the whole debt
  function describe(entry) {
    const opening = isDebtOpening(entry);
    return {
      kind: opening ? t(`debts.kind.${full.kind}`) : entry.category?.name,
      amount: formatTransactionAmount(entry),
      tone: amountTone(entry),
      deleteLabel: opening ? null : t('debts.history.deletePayment', { amount: formatVnd(entry.amount) }),
    };
  }

  async function handleDelete(entry) {
    await deleteTransaction(entry._id);
    toast.success(t('debts.history.deleted'));
    // Its row goes at once: a second click on it would ask for the same delete again. The sums come with the new history.
    // reload() and not refresh(): when that fails, the old sums must not stay on screen.
    state.change((current) => ({ ...current, history: current.history.filter((item) => item._id !== entry._id) }));
    state.reload();
    onChanged();
  }

  return (
    <MoneyHistoryDialog
      title={t('debts.history.title', { name: debt.person })}
      state={state}
      loadingText={t('debts.history.loading')}
      summary={
        full &&
        t(full.kind === 'borrow' ? 'debts.history.summaryBorrow' : 'debts.history.summaryLend', {
          paid: formatVnd(full.paid),
          principal: formatVnd(full.principal),
        })
      }
      entries={full?.history}
      describe={describe}
      onDelete={handleDelete}
      onClose={onClose}
    />
  );
}
