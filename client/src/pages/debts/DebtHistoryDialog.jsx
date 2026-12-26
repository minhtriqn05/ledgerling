import { useTranslation } from 'react-i18next';
import { deleteTransaction } from '../../api/transactions.js';
import { useToast } from '../../context/ToastContext.jsx';
import { forget, keep } from '../../data/patch.js';
import { historyOfDebt } from '../../data/queries.js';
import { useAnswer } from '../../data/useAnswer.js';
import { formatVnd } from '../../utils/format.js';
import { amountTone, formatTransactionAmount, isDebtOpening } from '../../utils/transactionKinds.js';
import MoneyHistoryDialog from '../../components/MoneyHistoryDialog/MoneyHistoryDialog.jsx';

// Every transaction of one debt, newest first: the payments (with a delete button for one made by mistake) and, at the
// bottom, the transaction that opened it. It loads the debt itself.
export default function DebtHistoryDialog({ debt, onClose }) {
  const { t } = useTranslation();
  const toast = useToast();
  const history = historyOfDebt(debt._id);
  const state = useAnswer(history);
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

  async function handleDelete({ _id }) {
    await deleteTransaction(_id);
    toast.success(t('debts.history.deleted'));
    // Its row goes at once. The sums come with the new history, and when that does not come, the old ones must not stay on
    // screen.
    keep(history.key, (current) => ({ ...current, history: current.history.filter((item) => item._id !== _id) }));
    state.reload().then(({ isError }) => isError && forget(history.key));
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
      question={{ title: t('debts.history.deleteQuestion'), text: t('debts.history.deleteText') }}
      onDelete={handleDelete}
      onClose={onClose}
    />
  );
}
