import { useTranslation } from 'react-i18next';
import { reportOfYear } from '../../data/queries.js';
import { useAnswer, useShown } from '../../data/useAnswer.js';
import { formatVnd } from '../../utils/format.js';
import { formatMonthName, formatMonthShort } from '../../utils/vnDate.js';
import Changing from '../../components/Changing/Changing.jsx';
import Vnd from '../../components/Amount/Vnd.jsx';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.jsx';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
import Skeleton from '../../components/Skeleton/Skeleton.jsx';
import SrOnly from '../../components/SrOnly/SrOnly.jsx';
import EmptyPeriod from '../dashboard/EmptyPeriod.jsx';
import CardRow from './CardRow.jsx';
import ReportTable from './ReportTable.jsx';
import StatCard from './StatCard.jsx';
import { YearlyChart, YearlyLegend } from './ReportCharts.jsx';
import styles from './YearlyTab.module.css';

// Nothing at all has no color
const toneOf = (amount, tone) => (amount === 0 ? styles.nothing : tone);

// The exact numbers of the 12 months
function MonthTable({ months }) {
  const { t } = useTranslation();

  return (
    <ReportTable tight label={t('reports.monthByMonth')}>
      <thead>
        <tr>
          <th scope="col">{t('reports.month')}</th>
          <th scope="col">{t('common.income')}</th>
          <th scope="col">{t('common.expense')}</th>
          <th scope="col">{t('common.net')}</th>
        </tr>
      </thead>
      <tbody>
        {months.map((m) => (
          <tr key={m.month}>
            <th scope="row">{formatMonthShort(m.month)}</th>
            <td className={toneOf(m.income, styles.income)}>
              <Vnd value={m.income} />
            </td>
            <td className={toneOf(m.expense, styles.expense)}>
              <Vnd value={m.expense} />
            </td>
            <td className={toneOf(m.balance)}>
              <Vnd value={m.balance} />
            </td>
          </tr>
        ))}
      </tbody>
    </ReportTable>
  );
}

// What is known of a year before its report is there: the names of its months
const waitingReport = (year) => ({
  totals: {},
  months: Array.from({ length: 12 }, (_, index) => ({ month: `${year}-${String(index + 1).padStart(2, '0')}` })),
});

// The month with the highest expense, next to the title of the chart. month: null in a year without any, undefined while the
// report loads.
function HighestMonth({ month }) {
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
export default function YearlyTab({ year: wanted }) {
  const { t } = useTranslation();
  const { data: report, loading, error, reload, changing } = useAnswer(reportOfYear(wanted), { keepPrevious: true });
  const year = useShown(wanted, changing);

  if (error) return <ErrorState message={error} onRetry={reload} />;

  const { totals, months, topExpenseMonth } = report ?? waitingReport(year);
  const total = (amount) => (report ? formatVnd(amount) : undefined);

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
        icon="chart"
        tone="sky"
        title={t('reports.incomeExpenseByMonth')}
        subtitle={year}
        actions={
          <div className={styles.headerExtra}>
            <HighestMonth month={topExpenseMonth} />
            <YearlyLegend />
          </div>
        }
      >
        <YearlyChart months={report?.months} year={year} />
      </CollapsibleCard>

      <CollapsibleCard id="reports.monthByMonth" icon="transactions" tone="mint" title={t('reports.monthByMonth')} subtitle={year}>
        <MonthTable months={months} />
      </CollapsibleCard>
    </Changing>
  );
}
