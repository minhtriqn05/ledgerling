import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { copyBudgets } from '../../api/budgets.ts';
import { allCategories, budgetsOf } from '../../data/queries.ts';
import { preload, useAnswer, useShown } from '../../data/useAnswer.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { useRequest } from '../../hooks/useRequest.ts';
import { currentMonth, formatMonth, isAppMonth, shiftMonth } from '../../utils/vnDate.ts';

// The month on screen: the one of the link (a notification links here with ?month=2026-10), or this month. Then the arrows
// of the page change it.
function useMonth() {
  const [searchParams] = useSearchParams();
  const param = searchParams.get('month');
  const linkedMonth = param && isAppMonth(param) ? param : '';
  const [month, setMonth] = useState(() => linkedMonth || currentMonth());

  // Another notification link while this page is already open
  const [followed, setFollowed] = useState(linkedMonth);
  if (linkedMonth !== followed) {
    setFollowed(linkedMonth);
    if (linkedMonth) setMonth(linkedMonth);
  }

  return [month, setMonth] as const;
}

// The budgets of one month. shown: the month of the budgets on screen, while those of another month are on their way (changing).
export function useBudgets() {
  const { t } = useTranslation();
  const toast = useToast();
  const [month, setMonth] = useMonth();
  const { data, loading, error, reload, changing } = useAnswer(budgetsOf(month), { keepPrevious: true });
  const shown = useShown(month, changing);
  const { busy: copying, run } = useRequest();
  // For the form that adds one: they are there when it opens (useFreeCategories.ts)
  useEffect(() => preload([allCategories]), []);

  // Copies last month's budgets into the month on screen
  function copyLastMonth() {
    const lastMonth = shiftMonth(month, -1);
    run(async () => {
      const { copied } = await copyBudgets(lastMonth, month);
      if (copied === 0) toast.error(t('budgets.nothingToCopy', { month: formatMonth(lastMonth) }));
      else toast.success(t('budgets.copied', { count: copied }));
    }, toast.error);
  }

  const list = data ?? [];
  return {
    month,
    setMonth,
    shown,
    changing,
    list,
    // "No budgets in October" is not true for the month that is on its way, and its buttons would act on that one
    loading: loading || (changing && list.length === 0),
    error,
    reload,
    copying,
    copyLastMonth,
  };
}
