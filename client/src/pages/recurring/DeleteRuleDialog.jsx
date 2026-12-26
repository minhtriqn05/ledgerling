import { useTranslation } from 'react-i18next';
import { deleteRecurringRule } from '../../api/recurring.js';
import { takeFrom } from '../../data/patch.js';
import { allRules } from '../../data/queries.js';
import { formatSignedVnd } from '../../utils/format.js';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.jsx';

// "Are you sure?" step before a rule is deleted. Its row goes at once; onDeleted() runs after the API said OK.
export default function DeleteRuleDialog({ rule, onDeleted, onClose }) {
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
