import { useTranslation } from 'react-i18next';
import { deleteContribution } from '../../api/goals.ts';
import type { Contribution, Goal } from '../../api/types.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { goalsInOrder } from '../../data/order.ts';
import { keep, savedIn } from '../../data/patch.ts';
import { allGoals, historyOfGoal } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { formatSignedVnd, formatVnd } from '../../utils/format.ts';
import MoneyHistoryDialog from '../../components/MoneyHistoryDialog/MoneyHistoryDialog.tsx';

// The money set aside for one goal and taken back, each with its wallet (a delete also takes its savings line out of the
// expenses). It loads the goal itself: the list on the page has no history, so only the id and the name of `goal` are used.
export default function HistoryDialog({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const history = historyOfGoal(goal._id);
  const state = useAnswer(history);
  const full = state.data;

  function describe(entry: Contribution) {
    const isDeposit = entry.amount > 0;
    const amount = Math.abs(entry.amount);
    const tone: 'income' | 'expense' = isDeposit ? 'income' : 'expense';
    return {
      kind: isDeposit ? t('goals.deposit') : t('goals.withdrawal'),
      amount: formatSignedVnd(amount, tone),
      tone,
      deleteLabel: t(isDeposit ? 'goals.deleteDeposit' : 'goals.deleteWithdrawal', { amount: formatVnd(amount) }),
    };
  }

  async function handleDelete(entry: Contribution) {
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
