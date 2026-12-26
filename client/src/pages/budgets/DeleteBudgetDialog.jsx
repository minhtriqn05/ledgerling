import { useTranslation } from 'react-i18next';
import { deleteBudget } from '../../api/budgets.js';
import { takeFrom } from '../../data/patch.js';
import { budgetsOf } from '../../data/queries.js';
import { formatVnd } from '../../utils/format.js';
import { formatMonth } from '../../utils/vnDate.js';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.jsx';

// "Are you sure?" step before a budget is deleted. Its card goes at once; onDeleted() runs after the API said OK.
export default function DeleteBudgetDialog({ budget, onDeleted, onClose }) {
  const { t } = useTranslation();
  return (
    <ConfirmDialog
      title={t('budgets.deleteQuestion')}
      name={budget.category.name}
      details={`${t('budgets.forMonth', { month: formatMonth(budget.month) })} · ${formatVnd(budget.amount)}`}
      text={t('budgets.deleteText')}
      action={() => deleteBudget(budget._id)}
      show={() => takeFrom(budgetsOf(budget.month).key, budget._id)}
      onDone={onDeleted}
      onClose={onClose}
    />
  );
}
