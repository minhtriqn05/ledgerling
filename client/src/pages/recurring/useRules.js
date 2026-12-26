import { useTranslation } from 'react-i18next';
import { toggleRecurringRule } from '../../api/recurring.js';
import { useToast } from '../../context/ToastContext.jsx';
import { savedIn } from '../../data/patch.js';
import { allCategories, allRules } from '../../data/queries.js';
import { useAnswer, useChoices } from '../../data/useAnswer.js';
import { useQuickChange } from '../../hooks/useQuickChange.js';

// The weekly and monthly rules, and the categories their form offers.
// The API sorts the rules: the ones that are on first, then by their next run.
export function useRules() {
  const { t } = useTranslation();
  const toast = useToast();
  const quickChange = useQuickChange();
  const { data, loading, error, reload } = useAnswer(allRules);
  const categories = useChoices(allCategories);

  async function toggle(rule) {
    const active = !rule.active;
    const { show, send } = savedIn(allRules.key, { ...rule, active }, () => toggleRecurringRule(rule._id, active));
    if (await quickChange(show, send)) toast.success(active ? t('recurring.turnedOn') : t('recurring.turnedOff'));
  }

  return { rules: data ?? [], categories, loading, error, reload, toggle };
}
