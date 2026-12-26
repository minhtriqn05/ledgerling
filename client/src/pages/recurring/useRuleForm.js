import { useTranslation } from 'react-i18next';
import { createRecurringRule, updateRecurringRule } from '../../api/recurring.js';
import { useFields } from '../../hooks/useFields.js';
import { useSave } from '../../hooks/useSave.js';
import { toDateInput, todayInput } from '../../utils/vnDate.js';

// The fields of the rule that is edited, or of a new one: a monthly expense that starts today
const startFields = (rule) => ({
  type: rule?.category.type ?? 'expense',
  amount: rule ? String(rule.amount) : '', // digits only
  categoryId: rule?.category._id ?? '',
  frequency: rule?.frequency ?? 'monthly',
  startDate: rule ? toDateInput(rule.startDate) : todayInput(),
  endDate: rule?.endDate ? toDateInput(rule.endDate) : '', // '' = the rule has no end
  note: rule?.note ?? '',
});

// The state of RuleFormDialog: the fields, their checks and the request.
// change({ amount: '5000' }) changes one or more fields. onSaved(rule) receives the rule returned by the API.
export function useRuleForm({ rule, onSaved }) {
  const { t } = useTranslation();
  const [fields, change] = useFields(() => startFields(rule));
  const { saving, error, setError, save } = useSave(onSaved);

  function submit() {
    const { categoryId, amount, note, frequency, startDate, endDate } = fields;
    // Basic checks first; the server validates again.
    if (!Number(amount)) return setError(t('form.enterAmount'));
    if (!categoryId) return setError(t('form.chooseCategory'));
    // Same format, so comparing the strings compares the days
    if (endDate && endDate <= startDate) return setError(t('recurring.endAfterStart'));

    const data = { categoryId, amount: Number(amount), note: note.trim(), frequency, startDate, endDate: endDate || null };
    save(() => (rule ? updateRecurringRule(rule._id, data) : createRecurringRule(data)));
  }

  return { fields, change, submit, saving, error };
}
