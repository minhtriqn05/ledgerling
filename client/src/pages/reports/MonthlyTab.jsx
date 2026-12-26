import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { insightsOf, reportOfMonth } from '../../data/queries.js';
import { preload, useAnswer } from '../../data/useAnswer.js';
import { formatVnd } from '../../utils/format.js';
import { formatMonth, formatMonthTitle } from '../../utils/vnDate.js';
import Changing from '../../components/Changing/Changing.jsx';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.jsx';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
import Skeleton from '../../components/Skeleton/Skeleton.jsx';
import SrOnly from '../../components/SrOnly/SrOnly.jsx';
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

// "↑ 13.6% vs the same period last month", or only that there was nothing. change: as in utils/reports.js, undefined while the
// report loads. The badge has the whole sentence for screen readers, so the words beside it are for the eye.
function ChangeFromLastMonth({ change, kind }) {
  const { t } = useTranslation();
  if (change === undefined) return <Skeleton width="10em" height="22px" />;
  if (change === null) return t('reports.noDataLastMonth');

  return (
    <>
      <ChangeBadge change={change} kind={kind} />
      <span aria-hidden="true">{t('reports.vsLastMonth')}</span>
    </>
  );
}

// How much more or less money was left than in the same period last month; null when nothing came in or went out in it
function balanceChange({ totals, previousTotals: before }) {
  return before.income === 0 && before.expense === 0 ? null : totals.balance - before.balance;
}

// One of the three totals. total and change: undefined while the report loads.
function Total({ tone, icon, label, total, change }) {
  return (
    <StatCard tone={tone} icon={icon} label={label} value={total === undefined ? undefined : formatVnd(total)}>
      <ChangeFromLastMonth change={change} kind={tone} />
    </StatCard>
  );
}

// No income and no expense in the month: the cards and charts would only show zeros. (There can be debt transactions, which
// are neither.) An expense total of 0 is not enough to know it: savings taken back can make up for exactly what was spent.
const hasNothing = ({ totals, largestExpense, dailyExpense }) =>
  totals.income === 0 && !largestExpense && dailyExpense.every((day) => day.total === 0);

// The Monthly tab: three cards with the change from last month, a few facts, the daily expense line, the insights, and the
// top 5 categories and tags. Everything but the insights comes from GET /api/reports/monthly. While it loads, all of it is
// there without the numbers, so nothing jumps when they come.
export default function MonthlyTab({ month: wanted }) {
  const { t } = useTranslation();
  const { data: report, loading, error, reload, changing } = useAnswer(reportOfMonth(wanted), { keepPrevious: true });
  // The card with the insights turns to the new month together with the report, so it is asked for in the same moment
  useEffect(() => preload([insightsOf(wanted)]), [wanted]);

  if (error) return <ErrorState message={error} onRetry={reload} />;

  const { month, totals, changes, averagePerDay, noSpendDays, largestExpense, dailyExpense, topCategories, topTags } =
    report ?? { month: wanted, totals: {}, changes: {} };

  if (report && hasNothing(report)) {
    return <EmptyPeriod title={t('reports.noneInMonth', { month: formatMonth(month) })} text={t('reports.emptyText')} />;
  }

  return (
    <Changing busy={changing} className={styles.tab}>
      <SrOnly role="status">{loading && t('reports.loading')}</SrOnly>
      <CardRow label={t('common.totalsFor', { period: formatMonth(month) })}>
        <Total tone="income" icon="arrowDownLeft" label={t('common.income')} total={totals.income} change={changes.income} />
        <Total tone="expense" icon="arrowUpRight" label={t('common.expense')} total={totals.expense} change={changes.expense} />
        <Total tone="balance" icon="chart" label={t('common.net')} total={totals.balance} change={report ? balanceChange(report) : undefined} />
      </CardRow>

      <QuickFacts averagePerDay={averagePerDay} noSpendDays={noSpendDays} largestExpense={largestExpense} />

      <section className={styles.row}>
        <CollapsibleCard
          id="reports.dailyExpense"
          className={styles.chartCard}
          icon="chart"
          tone="coral"
          title={t('reports.dailyExpense')}
          subtitle={formatMonthTitle(month)}
        >
          <DailyExpenseChart dailyExpense={dailyExpense} month={month} />
        </CollapsibleCard>
        <InsightsCard month={month} cardId="reports.insights" />
      </section>

      <section className={styles.row}>
        <TopCategories month={month} categories={topCategories} />
        <TopTags month={month} tags={topTags} />
      </section>
    </Changing>
  );
}
