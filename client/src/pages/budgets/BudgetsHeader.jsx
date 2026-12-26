import { useTranslation } from 'react-i18next';
import { formatVnd } from '../../utils/format.js';
import { formatMonth } from '../../utils/vnDate.js';
import Button from '../../components/Button/Button.jsx';
import MonthPicker from '../../components/MonthPicker/MonthPicker.jsx';
import { HeroStat, HeroStats } from '../../components/PageHeader/HeroStat.jsx';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';

// The top of the Budgets page: the month with its totals, the month picker and "Add budget". budgets: what useBudgets gives.
export default function BudgetsHeader({ budgets, onAdd }) {
  const { t } = useTranslation();
  const { list, loading, error, setMonth } = budgets;
  const ready = !loading && !error;
  const month = formatMonth(budgets.month);
  const totalLimit = list.reduce((sum, budget) => sum + budget.amount, 0);
  const totalSpent = list.reduce((sum, budget) => sum + budget.spent, 0);
  const over = totalLimit < totalSpent;

  return (
    <PageHeader
      icon="gauge"
      title={t('nav.budgets')}
      subtitle={ready ? `${month} · ${t('budgets.count', { count: list.length })}` : month}
      subtitleReserve={ready ? undefined : ` · ${t('budgets.count', { count: 10 })}`}
      stats={
        ready && list.length > 0 ? (
          <HeroStats label={t('common.totalsFor', { period: month })}>
            <HeroStat icon="gauge" label={t('budgets.totalLimit')} value={formatVnd(totalLimit)} />
            <HeroStat tone="expense" icon="arrowUpRight" label={t('budgets.totalSpent')} value={formatVnd(totalSpent)} />
            <HeroStat
              tone={over ? 'expense' : 'income'}
              icon={over ? 'alert' : 'check'}
              label={t('budgets.totalLeft')}
              value={formatVnd(totalLimit - totalSpent)}
            />
          </HeroStats>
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
