import { useTranslation } from 'react-i18next';
import { getYearlyReport } from '../../api/reports.js';
import { useLoad } from '../../hooks/useLoad.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { formatVnd } from '../../utils/format.js';
import { formatMonthName, formatMonthShort } from '../../utils/vnDate.js';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
import EmptyPeriod from '../dashboard/EmptyPeriod.jsx';
import CardRow from './CardRow.jsx';
import ReportTable from './ReportTable.jsx';
import StatCard from './StatCard.jsx';
import { YearlyChart, YearlyLegend } from './ReportCharts.jsx';
import styles from './YearlyTab.module.css';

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
          <th scope="col">{t('common.balance')}</th>
        </tr>
      </thead>
      <tbody>
        {months.map((m) => (
          <tr key={m.month}>
            <th scope="row">{formatMonthShort(m.month)}</th>
            <td className={styles.income}>{formatVnd(m.income)}</td>
            <td className={styles.expense}>{formatVnd(m.expense)}</td>
            <td>{formatVnd(m.balance)}</td>
          </tr>
        ))}
      </tbody>
    </ReportTable>
  );
}

// The Yearly tab: the totals of the year, income and expense of the 12 months as bars, and a table with the exact numbers.
// Everything comes from GET /api/reports/yearly.
export default function YearlyTab({ year }) {
  const { t } = useTranslation();
  const { data: report, loading, error, reload, refresh } = useLoad(() => getYearlyReport(year), [year]);
  useLiveRefresh(['transactions', 'categories'], refresh);

  if (loading) return <LoadingState skeleton="cards">{t('reports.loading')}</LoadingState>;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const { totals, months, topExpenseMonth } = report;

  // No income and no expense in any month. The totals of the year are not enough to know it: savings set aside in one
  // month and taken back in another add up to 0.
  if (months.every((m) => m.income === 0 && m.expense === 0)) {
    return <EmptyPeriod title={t('reports.noneInYear', { year })} text={t('reports.emptyText')} />;
  }

  return (
    <div className={styles.tab}>
      <CardRow label={t('common.totalsFor', { period: year })}>
        <StatCard tone="income" icon="arrowDownLeft" label={t('common.totalIncome')} value={formatVnd(totals.income)} />
        <StatCard tone="expense" icon="arrowUpRight" label={t('common.totalExpense')} value={formatVnd(totals.expense)} />
        <StatCard tone="balance" icon="wallet" label={t('common.balance')} value={formatVnd(totals.balance)} />
      </CardRow>

      <CollapsibleCard
        id="reports.incomeExpenseByMonth"
        icon="chart"
        tone="sky"
        title={t('reports.incomeExpenseByMonth')}
        subtitle={year}
        actions={
          <div className={styles.headerExtra}>
            {topExpenseMonth && (
              <p className={styles.topMonth}>
                <span>{t('reports.highestMonth')}</span>
                <strong>{formatMonthName(topExpenseMonth.month)}</strong>
                <span>{formatVnd(topExpenseMonth.expense)}</span>
              </p>
            )}
            <YearlyLegend />
          </div>
        }
      >
        <YearlyChart months={months} year={year} />
      </CollapsibleCard>

      <CollapsibleCard id="reports.monthByMonth" icon="transactions" tone="mint" title={t('reports.monthByMonth')} subtitle={year}>
        <MonthTable months={months} />
      </CollapsibleCard>
    </div>
  );
}
