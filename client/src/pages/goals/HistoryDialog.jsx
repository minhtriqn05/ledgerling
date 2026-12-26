import { useTranslation } from 'react-i18next';
import { deleteContribution } from '../../api/goals.js';
import { useToast } from '../../context/ToastContext.jsx';
import { goalsInOrder } from '../../data/order.js';
import { keep, savedIn } from '../../data/patch.js';
import { allGoals, historyOfGoal } from '../../data/queries.js';
import { useAnswer } from '../../data/useAnswer.js';
import { formatSignedVnd, formatVnd } from '../../utils/format.js';
import MoneyHistoryDialog from '../../components/MoneyHistoryDialog/MoneyHistoryDialog.jsx';

// The money set aside for one goal and taken back, each with its wallet (a delete also takes its savings line out of the
// expenses). It loads the goal itself: the list on the page has no history, so only the id and the name of `goal` are used.
export default function HistoryDialog({ goal, onClose }) {
  const { t } = useTranslation();
  const toast = useToast();
  const history = historyOfGoal(goal._id);
  const state = useAnswer(history);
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
    // The API answers with the goal as it is now: the card behind the dialog gets its new amount too
    const updated = await savedIn(allGoals.key, goal, () => deleteContribution(goal._id, entry._id), goalsInOrder).send();
    keep(history.key, () => updated);
    toast.success(t('goals.entryDeleted'));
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
      question={{ title: t('goals.deleteEntryQuestion'), text: t('goals.deleteEntryText') }}
      onDelete={handleDelete}
      onClose={onClose}
    />
  );
}
