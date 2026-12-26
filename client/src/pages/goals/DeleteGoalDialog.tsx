import { useTranslation } from 'react-i18next';
import { deleteGoal } from '../../api/goals.ts';
import type { Goal } from '../../api/types.ts';
import { takeFrom } from '../../data/patch.ts';
import { allGoals } from '../../data/queries.ts';
import { formatVnd } from '../../utils/format.ts';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.tsx';

// "Are you sure?" step before a goal is deleted. Its card goes at once; onDeleted() runs after the API said OK.
export default function DeleteGoalDialog({ goal, onDeleted, onClose }: { goal: Goal; onDeleted: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <ConfirmDialog
      title={t('goals.deleteQuestion')}
      name={goal.name}
      details={t('goals.savedOf', { saved: formatVnd(goal.savedAmount), target: formatVnd(goal.targetAmount) })}
      text={t('goals.deleteText')}
      action={() => deleteGoal(goal._id)}
      show={() => takeFrom(allGoals.key, goal._id)}
      onDone={onDeleted}
      onClose={onClose}
    />
  );
}
