import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../api/axios.js';
import { getCategories } from '../../api/categories.js';
import { getRecurringRules, toggleRecurringRule } from '../../api/recurring.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { useLoad } from '../../hooks/useLoad.js';

async function loadRules() {
  const [categories, rules] = await Promise.all([getCategories(), getRecurringRules()]);
  return { categories, rules };
}

// The weekly and monthly rules, with the categories their form offers.
// The API sorts the rules: the ones that are on first, then by their next run.
export function useRules() {
  const { t } = useTranslation();
  const toast = useToast();
  const { data, loading, error, reload, refresh, change } = useLoad(loadRules, []);
  // The id of the rule whose switch is waiting for the API
  const [togglingId, setTogglingId] = useState(null);

  // Another device changed something: the rows change in place, an open dialog stays open
  useLiveRefresh(['recurring', 'categories'], refresh);

  // Shows the change right away, then asks for the list again in the background: the place of a rule in it can change.
  function changeRules(update) {
    change((current) => ({ ...current, rules: update(current.rules) }));
    refresh();
  }

  function showDeleted(rule) {
    changeRules((rules) => rules.filter((other) => other._id !== rule._id));
  }

  async function toggle(rule) {
    setTogglingId(rule._id);
    try {
      const saved = await toggleRecurringRule(rule._id);
      toast.success(saved.active ? t('recurring.turnedOn') : t('recurring.turnedOff'));
      changeRules((rules) => rules.map((other) => (other._id === saved._id ? saved : other)));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setTogglingId(null);
    }
  }

  return { rules: data?.rules ?? [], categories: data?.categories ?? [], loading, error, reload, togglingId, toggle, showDeleted };
}
