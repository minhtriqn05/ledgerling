import { useTranslation } from 'react-i18next';
import { currentMonth, daysLeftInMonth, formatMonthTitle } from '../../utils/vnDate.ts';
import RollingNumber from '../../components/Amount/RollingNumber.tsx';
import PageHeader from '../../components/PageHeader/PageHeader.tsx';
import { leftWithin } from './leftWithin.ts';
import type { useBudgets } from './useBudgets.ts';

const names = (list: { category: { name: string } }[]) => list.map(({ category }) => category.name).join(', ');

// The head of the Budgets page: how much can still be spent within the limits of the month, and which of them are used up.
// budgets: what useBudgets gives.
export default function BudgetsHeader({ budgets }: { budgets: ReturnType<typeof useBudgets> }) {
  const { t } = useTranslation();
  const { list, loading, error, shown } = budgets;
  const ready = !loading && !error;
  const over = list.filter(({ status }) => status === 'over');
  const isNow = shown === currentMonth();

  return (
    <PageHeader
      object="jar"
      title={t('nav.budgets')}
      lead={
        <>
          <p>{isNow ? t('budgets.within') : t('budgets.withinOf', { month: formatMonthTitle(shown) })}</p>
          <RollingNumber value={ready ? leftWithin(list) : undefined} testId="budgets-left" />
        </>
      }
      subtitle={
        ready && list.length > 0 ? (
          <>
            {over.length > 0 ? t('budgets.areOver', { count: over.length, names: names(over) }) : t('budgets.noneOver')}
            {isNow && ` ${t('budgets.daysLeft', { count: daysLeftInMonth() })}`}
          </>
        ) : undefined
      }
      subtitleReserve={ready ? undefined : t('budgets.noneOver')}
    />
  );
}
