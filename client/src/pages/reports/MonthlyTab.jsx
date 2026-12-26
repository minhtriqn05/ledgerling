import { useTranslation } from 'react-i18next';
import { getMonthlyReport } from '../../api/reports.js';
import { useLoad } from '../../hooks/useLoad.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { formatVnd } from '../../utils/format.js';
import { formatMonth } from '../../utils/vnDate.js';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
import EmptyPeriod from '../dashboard/EmptyPeriod.jsx';
import CardRow from './CardRow.jsx';
import ChangeBadge from './ChangeBadge.jsx';
import InsightsCard from './InsightsCard.jsx';
import QuickFacts from './QuickFacts.jsx';
import StatCard from './StatCard.jsx';
import TopCategories from './TopCategories.jsx';
import TopTags from './TopTags.jsx';
import { DailyExpenseChart } from './ReportCharts.jsx';
import styles from './MonthlyTab.module.css';

// "↑ 13.6% vs last month", or only "No data last month"
function ChangeFromLastMonth({ percent, kind }) {
  const { t } = useTranslation();

  return (
    <>
      <ChangeBadge percent={percent} kind={kind} />
      {percent !== null && <span>{t('reports.vsLastMonth')}</span>}
    </>
  );
}

// The Monthly tab: three cards with the change from last month, a few facts, the daily expense line, the insights, and the
// top 5 categories and tags. Everything but the insights comes from GET /api/reports/monthly.
export default function MonthlyTab({ month }) {
  const { t } = useTranslation();
  const { data: report, loading, error, reload, refresh } = useLoad(() => getMonthlyReport(month), [month]);
  useLiveRefresh(['transactions', 'categories'], refresh);

  if (loading) return <LoadingState skeleton="cards">{t('reports.loading')}</LoadingState>;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const { totals, changes, averagePerDay, noSpendDays, largestExpense, dailyExpense, topCategories, topTags } = report;

  // No income and no expense this month: the cards and charts would only show zeros. (There can be debt transactions,
  // which are neither.) An expense total of 0 is not enough to know it: savings taken back can make up for exactly what
  // was spent.
  if (totals.income === 0 && !largestExpense && dailyExpense.every((day) => day.total === 0)) {
    return <EmptyPeriod title={t('reports.noneInMonth', { month: formatMonth(month) })} text={t('reports.emptyText')} />;
  }

  return (
    <div className={styles.tab}>
      <CardRow label={t('common.totalsFor', { period: formatMonth(month) })}>
        <StatCard tone="income" icon="arrowDownLeft" label={t('common.income')} value={formatVnd(totals.income)}>
          <ChangeFromLastMonth percent={changes.income} kind="income" />
        </StatCard>
        <StatCard tone="expense" icon="arrowUpRight" label={t('common.expense')} value={formatVnd(totals.expense)}>
          <ChangeFromLastMonth percent={changes.expense} kind="expense" />
        </StatCard>
        <StatCard tone="balance" icon="wallet" label={t('common.balance')} value={formatVnd(totals.balance)}>
          <ChangeFromLastMonth percent={changes.balance} kind="balance" />
        </StatCard>
      </CardRow>

      <QuickFacts averagePerDay={averagePerDay} noSpendDays={noSpendDays} largestExpense={largestExpense} />

      <section className={styles.row}>
        <CollapsibleCard
          id="reports.dailyExpense"
          className={styles.chartCard}
          icon="chart"
          tone="coral"
          title={t('reports.dailyExpense')}
          subtitle={formatMonth(month)}
        >
          <DailyExpenseChart dailyExpense={dailyExpense} month={month} />
        </CollapsibleCard>
        <InsightsCard month={month} cardId="reports.insights" />
      </section>

      <section className={styles.row}>
        <TopCategories month={month} categories={topCategories} />
        <TopTags month={month} tags={topTags} />
      </section>
    </div>
  );
}
