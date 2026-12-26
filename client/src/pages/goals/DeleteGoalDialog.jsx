import { useTranslation } from 'react-i18next';
import { deleteGoal } from '../../api/goals.js';
import { formatVnd } from '../../utils/format.js';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.jsx';

// "Are you sure?" step before a goal is deleted. onDeleted(goal) runs after the API said OK.
export default function DeleteGoalDialog({ goal, onDeleted, onClose }) {
  const { t } = useTranslation();
  return (
    <ConfirmDialog
      title={t('goals.deleteQuestion')}
      name={goal.name}
      details={t('goals.savedOf', { saved: formatVnd(goal.savedAmount), target: formatVnd(goal.targetAmount) })}
      text={t('goals.deleteText')}
      action={() => deleteGoal(goal._id)}
      onDone={() => onDeleted(goal)}
      onClose={onClose}
    />
  );
}
