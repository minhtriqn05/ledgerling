import { useTranslation } from 'react-i18next';
import { toggleRecurringRule } from '../../api/recurring.ts';
import type { Category, RecurringRule } from '../../api/types.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { savedIn } from '../../data/patch.ts';
import { allCategories, allRules, allWallets } from '../../data/queries.ts';
import { useAnswer, useChoices } from '../../data/useAnswer.ts';
import { useQuickChange } from '../../hooks/useQuickChange.ts';

export type CategoriesAnswer = ReturnType<typeof useChoices<Category>>;

// The weekly and monthly rules, and the categories and wallets their form offers.
// The API sorts the rules: the ones that are on first, then by their next run.
export function useRules() {
  const { t } = useTranslation();
  const toast = useToast();
  const quickChange = useQuickChange();
  const { data, loading, error, reload } = useAnswer(allRules);
  const categories = useChoices(allCategories);
  const wallets = useChoices(allWallets).data ?? [];

  async function toggle(rule: RecurringRule) {
    const active = !rule.active;
    const { show, send } = savedIn(allRules.key, { ...rule, active }, () => toggleRecurringRule(rule._id, active));
    if (await quickChange(show, send)) toast.success(active ? t('recurring.turnedOn') : t('recurring.turnedOff'));
  }

  return { rules: data ?? [], categories, wallets, loading, error, reload, toggle };
}
