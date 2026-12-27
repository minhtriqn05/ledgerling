import { useTranslation } from 'react-i18next';
import { formatVnd } from '../../utils/format.ts';
import { formatMonth, formatMonthTitle } from '../../utils/vnDate.ts';
import Button from '../../components/Button/Button.tsx';
import Changing from '../../components/Changing/Changing.tsx';
import MonthPicker from '../../components/MonthPicker/MonthPicker.tsx';
import { HeroStat, HeroStats } from '../../components/PageHeader/HeroStat.tsx';
import PageHeader from '../../components/PageHeader/PageHeader.tsx';
import type { useBudgets } from './useBudgets.ts';

// The top of the Budgets page: the month with its totals, the month picker and "Add budget". budgets: what useBudgets gives.
export default function BudgetsHeader({ budgets, onAdd }: { budgets: ReturnType<typeof useBudgets>; onAdd: () => void }) {
  const { t } = useTranslation();
  const { list, loading, error, setMonth } = budgets;
  const ready = !loading && !error;
  const month = formatMonthTitle(budgets.shown);
  // A new budget counts once it is saved. Before that nobody knows what was spent in its category, and its limit alone would
  // make "Left to spend" too high.
  const known = list.filter(({ spent }) => spent !== undefined);
  const totalLimit = known.reduce((sum, budget) => sum + budget.amount, 0);
  const totalSpent = known.reduce((sum, budget) => sum + budget.spent, 0);
  const over = totalLimit < totalSpent;
  // Undefined: the place of the number is kept (HeroStat)
  const total = (amount: number) => (known.length > 0 ? formatVnd(amount) : undefined);

  return (
    <PageHeader
      icon="gauge"
      title={t('nav.budgets')}
      subtitle={ready ? `${month} · ${t('budgets.count', { count: list.length })}` : month}
      subtitleReserve={ready ? undefined : ` · ${t('budgets.count', { count: 10 })}`}
      stats={
        loading || (ready && list.length > 0) ? (
          <Changing busy={budgets.changing}>
            <HeroStats label={t('common.totalsFor', { period: formatMonth(budgets.shown) })}>
              <HeroStat icon="gauge" label={t('budgets.totalLimit')} value={total(totalLimit)} />
              <HeroStat tone="expense" icon="arrowUpRight" label={t('budgets.totalSpent')} value={total(totalSpent)} />
              <HeroStat
                tone={over ? 'expense' : 'income'}
                icon={over ? 'alert' : 'check'}
                label={t('budgets.totalLeft')}
                value={total(totalLimit - totalSpent)}
              />
            </HeroStats>
          </Changing>
        ) : null
      }
    >
      <MonthPicker month={budgets.month} onChange={setMonth} />
      <Button needsNetwork icon="plus" onClick={onAdd} disabled={!ready}>
        {t('budgets.add')}
      </Button>
    </PageHeader>
  );
}
