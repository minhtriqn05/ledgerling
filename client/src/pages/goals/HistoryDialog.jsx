import { useTranslation } from 'react-i18next';
import { deleteContribution, getGoal } from '../../api/goals.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useLoad } from '../../hooks/useLoad.js';
import { formatSignedVnd, formatVnd } from '../../utils/format.js';
import MoneyHistoryDialog from '../../components/MoneyHistoryDialog/MoneyHistoryDialog.jsx';

// The money set aside for one goal and taken back, each with its wallet (a delete also takes its savings line out of the
// expenses). It loads the goal itself: the list on the page has no history, so only the id and the name of `goal` are used.
// onChanged(goal) receives the goal returned after a delete, so the page can show the new saved amount.
export default function HistoryDialog({ goal, onChanged, onClose }) {
  const { t } = useTranslation();
  const toast = useToast();
  const state = useLoad(() => getGoal(goal._id), [goal._id]);
  const full = state.data;

  function describe(entry) {
    const isDeposit = entry.amount > 0;
    const amount = Math.abs(entry.amount);
    const tone = isDeposit ? 'income' : 'expense';
    return {
      kind: isDeposit ? t('goals.deposit') : t('goals.withdrawal'),
      amount: formatSignedVnd(amount, tone),
      tone,
      deleteLabel: t(isDeposit ? 'goals.deleteDeposit' : 'goals.deleteWithdrawal', { amount: formatVnd(amount) }),
    };
  }

  async function handleDelete(entry) {
    const updated = await deleteContribution(goal._id, entry._id);
    toast.success(t('goals.entryDeleted'));
    state.change(() => updated);
    onChanged(updated);
  }

  return (
    <MoneyHistoryDialog
      title={t('goals.historyTitle', { name: goal.name })}
      state={state}
      loadingText={t('goals.loadingHistory')}
      summary={full && t('goals.savedOf', { saved: formatVnd(full.savedAmount), target: formatVnd(full.targetAmount) })}
      entries={full?.contributions}
      emptyText={t('goals.noHistory')}
      describe={describe}
      onDelete={handleDelete}
      onClose={onClose}
    />
  );
}
