import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { MonthlyReport } from '../../api/types.ts';
import { insightsOf, reportOfMonth } from '../../data/queries.ts';
import { preload, useAnswer } from '../../data/useAnswer.ts';
import { formatVnd } from '../../utils/format.ts';
import { formatMonth, formatMonthTitle } from '../../utils/vnDate.ts';
import Changing from '../../components/Changing/Changing.tsx';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.tsx';
import KeepApart from '../../components/ErrorBoundary/KeepApart.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import type { IconName } from '../../components/Icon.tsx';
import Skeleton from '../../components/Skeleton/Skeleton.tsx';
import SrOnly from '../../components/SrOnly/SrOnly.tsx';
import EmptyPeriod from '../dashboard/EmptyPeriod.tsx';
import CardRow from './CardRow.tsx';
import ChangeBadge from './ChangeBadge.tsx';
import InsightsCard from './InsightsCard.tsx';
import QuickFacts from './QuickFacts.tsx';
import StatCard from './StatCard.tsx';
import TopCategories from './TopCategories.tsx';
import TopTags from './TopTags.tsx';
import { DailyExpenseChart } from './ReportCharts.tsx';
import styles from './MonthlyTab.module.css';

// "↑ 13.6% vs the same period last month", or only that there was nothing. change: as in utils/reports.ts, undefined while the
// report loads. The badge has the whole sentence for screen readers, so the words beside it are for the eye.
function ChangeFromLastMonth({ change, kind }: { change?: number | null; kind: string }) {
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
function balanceChange({ totals, previousTotals: before }: MonthlyReport) {
  return before.income === 0 && before.expense === 0 ? null : totals.balance - before.balance;
}

// One of the three totals. total and change: undefined while the report loads.
interface TotalProps {
  tone: 'income' | 'expense' | 'balance';
  icon: IconName;
  label: string;
  total?: number;
  change?: number | null;
}

function Total({ tone, icon, label, total, change }: TotalProps) {
  return (
    <StatCard tone={tone} icon={icon} label={label} value={total === undefined ? undefined : formatVnd(total)}>
      <ChangeFromLastMonth change={change} kind={tone} />
    </StatCard>
  );
}

// No income and no expense in the month: the cards and charts would only show zeros. (There can be debt transactions, which
// are neither.) An expense total of 0 is not enough to know it: savings taken back can make up for exactly what was spent.
const hasNothing = ({ totals, largestExpense, dailyExpense }: MonthlyReport) =>
  totals.income === 0 && !largestExpense && dailyExpense.every((day) => day.total === 0);

// All of the report, or only what is known of it while it loads
type ShownReport = Partial<Omit<MonthlyReport, 'month' | 'totals' | 'changes'>> & {
  month: string;
  totals: Partial<MonthlyReport['totals']>;
  changes: Partial<MonthlyReport['changes']>;
};

// The Monthly tab: three cards with the change from last month, a few facts, the daily expense line, the insights, and the
// top 5 categories and tags. Everything but the insights comes from GET /api/reports/monthly. While it loads, all of it is
// there without the numbers, so nothing jumps when they come.
export default function MonthlyTab({ month: wanted }: { month: string }) {
  const { t } = useTranslation();
  const { data: report, loading, error, reload, changing } = useAnswer(reportOfMonth(wanted), { keepPrevious: true });
  // The card with the insights turns to the new month together with the report, so it is asked for in the same moment
  useEffect(() => preload([insightsOf(wanted)]), [wanted]);

  if (error) return <ErrorState message={error} onRetry={reload} />;

  const { month, totals, changes, averagePerDay, noSpendDays, largestExpense, dailyExpense, previousDailyExpense, topCategories, topTags }: ShownReport =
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
        <KeepApart>
          <CollapsibleCard
            id="reports.dailyExpense"
            className={styles.chartCard}
            title={t('reports.dailyExpense')}
            subtitle={formatMonthTitle(month)}
          >
            <DailyExpenseChart month={month} dailyExpense={dailyExpense} previousDailyExpense={previousDailyExpense} />
          </CollapsibleCard>
          <InsightsCard month={month} cardId="reports.insights" />
        </KeepApart>
      </section>

      <section className={styles.row}>
        <KeepApart>
          <TopCategories month={month} categories={topCategories} />
          <TopTags month={month} tags={topTags} />
        </KeepApart>
      </section>
    </Changing>
  );
}
