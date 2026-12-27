import { useTranslation } from 'react-i18next';
import { deleteBudget } from '../../api/budgets.ts';
import type { Budget } from '../../api/types.ts';
import { takeFrom } from '../../data/patch.ts';
import { budgetsOf } from '../../data/queries.ts';
import { formatVnd } from '../../utils/format.ts';
import { formatMonth } from '../../utils/vnDate.ts';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.tsx';

// "Are you sure?" step before a budget is deleted. Its card goes at once; onDeleted() runs after the API said OK.
export default function DeleteBudgetDialog({ budget, onDeleted, onClose }: { budget: Budget; onDeleted: () => void; onClose: () => void }) {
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
