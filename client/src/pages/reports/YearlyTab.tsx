import { useTranslation } from 'react-i18next';
import type { YearlyReport } from '../../api/types.ts';
import { reportOfYear } from '../../data/queries.ts';
import { useAnswer, useShown } from '../../data/useAnswer.ts';
import { formatVnd } from '../../utils/format.ts';
import { formatMonthName } from '../../utils/vnDate.ts';
import Changing from '../../components/Changing/Changing.tsx';
import Vnd from '../../components/Amount/Vnd.tsx';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import Skeleton from '../../components/Skeleton/Skeleton.tsx';
import SrOnly from '../../components/SrOnly/SrOnly.tsx';
import EmptyPeriod from '../dashboard/EmptyPeriod.tsx';
import CardRow from './CardRow.tsx';
import StatCard from './StatCard.tsx';
import YearTable, { type ShownMonth } from './YearTable.tsx';
import { YearlyChart, YearlyLegend } from './ReportCharts.tsx';
import styles from './YearlyTab.module.css';

type ShownReport = {
  totals: Partial<YearlyReport['totals']>;
  months: ShownMonth[];
  topExpenseMonth?: YearlyReport['topExpenseMonth'];
};

// What is known of a year before its report is there: the names of its months
const waitingReport = (year: string): ShownReport => ({
  totals: {},
  months: Array.from({ length: 12 }, (_, index) => ({ month: `${year}-${String(index + 1).padStart(2, '0')}` })),
});

// The month with the highest expense, next to the title of the chart. month: null in a year without any, undefined while the
// report loads.
function HighestMonth({ month }: { month?: YearlyReport['topExpenseMonth'] }) {
  const { t } = useTranslation();
  if (month === null) return null;
  return (
    <p className={styles.topMonth}>
      <span>{t('reports.highestMonth')}</span>
      {month ? <strong>{formatMonthName(month.month)}</strong> : <Skeleton inline width="6em" />}
      <span>
        <Vnd value={month?.expense} />
      </span>
    </p>
  );
}

// The Yearly tab: the totals of the year, income and expense of the 12 months as bars, and a table with the exact numbers.
// Everything comes from GET /api/reports/yearly. While it loads, all of it is there without the numbers.
export default function YearlyTab({ year: wanted }: { year: string }) {
  const { t } = useTranslation();
  const { data: report, loading, error, reload, changing } = useAnswer(reportOfYear(wanted), { keepPrevious: true });
  const year = useShown(wanted, changing);

  if (error) return <ErrorState message={error} onRetry={reload} />;

  const { totals, months, topExpenseMonth }: ShownReport = report ?? waitingReport(year);
  const total = (amount?: number) => (report ? formatVnd(amount!) : undefined);

  // No income and no expense in any month. The totals of the year are not enough to know it: savings set aside in one
  // month and taken back in another add up to 0.
  if (report && months.every((m) => m.income === 0 && m.expense === 0)) {
    return <EmptyPeriod title={t('reports.noneInYear', { year })} text={t('reports.emptyText')} />;
  }

  return (
    <Changing busy={changing} className={styles.tab}>
      <SrOnly role="status">{loading && t('reports.loading')}</SrOnly>
      <CardRow label={t('common.totalsFor', { period: year })}>
        <StatCard tone="income" icon="arrowDownLeft" label={t('common.totalIncome')} value={total(totals.income)} />
        <StatCard tone="expense" icon="arrowUpRight" label={t('common.totalExpense')} value={total(totals.expense)} />
        <StatCard tone="balance" icon="chart" label={t('common.net')} value={total(totals.balance)} />
      </CardRow>

      <CollapsibleCard
        id="reports.incomeExpenseByMonth"
        title={t('reports.incomeExpenseByMonth')}
        subtitle={year}
        actions={
          <div className={styles.headerExtra}>
            <HighestMonth month={topExpenseMonth} />
            <YearlyLegend before={report?.months.some((m) => m.previousExpense > 0) ? Number(year) - 1 : undefined} />
          </div>
        }
      >
        <YearlyChart months={report?.months} year={year} />
      </CollapsibleCard>

      <CollapsibleCard id="reports.monthByMonth" title={t('reports.monthByMonth')} subtitle={year}>
        <YearTable months={months} />
      </CollapsibleCard>
    </Changing>
  );
}
