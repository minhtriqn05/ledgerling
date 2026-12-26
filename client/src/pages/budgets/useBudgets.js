import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../api/axios.js';
import { copyBudgets, deleteBudget, getBudgets } from '../../api/budgets.js';
import { getCategories } from '../../api/categories.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { useLoad } from '../../hooks/useLoad.js';
import { currentMonth, formatMonth, isAppMonth, shiftMonth } from '../../utils/vnDate.js';

// Same order as the API: by category name, ignoring upper / lower case.
function sortByCategory(list) {
  return [...list].sort((a, b) => a.category.name.localeCompare(b.category.name, 'en'));
}

// The month on screen: the one of the link (a notification links here with ?month=2026-10), or this month. Then the arrows
// of the page change it.
function useMonth() {
  const [searchParams] = useSearchParams();
  const param = searchParams.get('month');
  const linkedMonth = isAppMonth(param) ? param : '';
  const [month, setMonth] = useState(() => linkedMonth || currentMonth());

  // Another notification link while this page is already open
  useEffect(() => {
    if (linkedMonth) setMonth(linkedMonth);
  }, [linkedMonth]);

  return [month, setMonth];
}

// The budgets of one month, and the categories that can still get one in it
export function useBudgets() {
  const { t } = useTranslation();
  const toast = useToast();
  const [month, setMonth] = useMonth();
  const categories = useLoad(getCategories, []);
  const budgets = useLoad(() => getBudgets(month), [month]);
  const [copying, setCopying] = useState(false);

  // Another device changed something: an expense moves the progress bars, deleting a category removes its budgets
  useLiveRefresh(['budgets', 'transactions'], budgets.refresh);
  useLiveRefresh('categories', () => {
    categories.refresh();
    budgets.refresh();
  });

  function reload() {
    categories.reload();
    budgets.reload();
  }

  function showSaved(saved) {
    budgets.change((current) => sortByCategory([...current.filter((budget) => budget._id !== saved._id), saved]));
  }

  // Copies last month's budgets into the month on screen, then loads the list again.
  async function copyLastMonth() {
    const lastMonth = shiftMonth(month, -1);
    setCopying(true);
    try {
      const { copied } = await copyBudgets(lastMonth, month);
      if (copied === 0) {
        toast.error(t('budgets.nothingToCopy', { month: formatMonth(lastMonth) }));
        return;
      }
      toast.success(t('budgets.copied', { count: copied }));
      budgets.reload();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setCopying(false);
    }
  }

  // Called by the card after its own "Are you sure?" step. Errors are shown here as a toast.
  async function remove(budget) {
    try {
      await deleteBudget(budget._id);
      toast.success(t('budgets.deleted'));
      budgets.change((current) => current.filter((other) => other._id !== budget._id));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  // The page waits for the budgets only. The categories just fill the "Add budget" dialog, so an error there never hides
  // the budgets: a device that is offline may have the saved budgets (the Dashboard shows them too) but no categories.
  const { loading, error } = budgets;
  const list = budgets.data ?? [];
  // Only expense categories without a budget in this month can get a new one.
  const budgeted = new Set(list.map((budget) => budget.category._id));
  const available = categories.data?.filter((category) => category.type === 'expense' && !budgeted.has(category._id));
  const formProps = {
    availableCategories: available ?? null,
    categoriesFailed: Boolean(categories.error),
    onReloadCategories: categories.reload,
  };

  return { month, setMonth, list, loading, error, reload, formProps, copying, copyLastMonth, showSaved, remove };
}
