import { useTranslation } from 'react-i18next';
import { deleteRecurringRule } from '../../api/recurring.ts';
import type { RecurringRule } from '../../api/types.ts';
import { takeFrom } from '../../data/patch.ts';
import { allRules } from '../../data/queries.ts';
import { formatSignedVnd } from '../../utils/format.ts';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.tsx';

// "Are you sure?" step before a rule is deleted. Its row goes at once; onDeleted() runs after the API said OK.
interface DeleteRuleDialogProps {
  rule: RecurringRule;
  onDeleted: () => void;
  onClose: () => void;
}

export default function DeleteRuleDialog({ rule, onDeleted, onClose }: DeleteRuleDialogProps) {
  const { t } = useTranslation();
  return (
    <ConfirmDialog
      title={t('recurring.deleteQuestion')}
      name={rule.note || rule.category.name}
      details={`${rule.category.name} · ${formatSignedVnd(rule.amount, rule.category.type)}`}
      text={t('recurring.deleteText')}
      action={() => deleteRecurringRule(rule._id)}
      show={() => takeFrom(allRules.key, rule._id)}
      onDone={onDeleted}
      onClose={onClose}
    />
  );
}
