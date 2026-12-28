import { useTranslation } from 'react-i18next';
import type { MonthlyReport } from '../../api/types.ts';
import { reportOfMonth, summaryOf } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { useSpending } from '../../hooks/useSpending.ts';
import { formatShare } from '../../utils/format.ts';
import { formatMonth } from '../../utils/vnDate.ts';
import CategoryBars from '../../components/CategoryBars/CategoryBars.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import MonthsChart from '../../components/MonthFacts/MonthsChart.tsx';
import PageSection from '../../components/PageSection/PageSection.tsx';
import SrOnly from '../../components/SrOnly/SrOnly.tsx';
import { waitingSummary } from '../dashboard/waitingSummary.ts';
import EmptyPeriod from './EmptyPeriod.tsx';
import MonthDays from './MonthDays.tsx';
import WorthKnowing from './WorthKnowing.tsx';

// "Food costs the most, 38% of what was spent."
export function MonthWords({ period: month }: { period: string }) {
  const { t } = useTranslation();
  const { totals, spent } = useSpending(month);
  if (!totals) return '…';
  const largest = totals[0];
  return largest ? t('reports.mostOfMonth', { category: largest.name, percent: formatShare(largest.total, spent) }) : t('reports.noExpensesThisMonth');
}

// The six months that end with this one
export function MonthChart({ period: month }: { period: string }) {
  const { t } = useTranslation();
  const { data } = useAnswer(summaryOf(month));
  const months = (data ?? waitingSummary(month)).byMonth;
  // key: the columns grow once their numbers are there
  return <MonthsChart key={data ? 'here' : 'waiting'} label={t('reports.sixMonths', { month: formatMonth(month) })} months={months} first={month} />;
}

// No income and no expense in the month: everything below would only show zeros. (There can be debt transactions, which are
// neither.) An expense total of 0 is not enough to know it: savings taken back can make up for exactly what was spent.
const hasNothing = ({ totals, largestExpense, dailyExpense }: MonthlyReport) =>
  totals.income === 0 && !largestExpense && dailyExpense.every((day) => day.total === 0);

// Below the chart of the months: what each category cost, the days next to those of the month before, and what is worth knowing
export default function MonthlyTab({ period: month }: { period: string }) {
  const { t } = useTranslation();
  const { data: report, loading, error, reload } = useAnswer(reportOfMonth(month));
  const { totals = [], spent } = useSpending(month);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (report && hasNothing(report)) {
    return <EmptyPeriod title={t('reports.noneInMonth', { month: formatMonth(month) })} text={t('reports.emptyText')} />;
  }
  return (
    <>
      <SrOnly role="status">{loading && t('reports.loading')}</SrOnly>
      {totals.length > 0 && (
        <PageSection title={t('reports.whereMoneyWent')}>
          <CategoryBars totals={totals} spent={spent} month={month} />
        </PageSection>
      )}
      <MonthDays month={month} report={report ?? undefined} />
      <WorthKnowing month={month} report={report ?? undefined} />
    </>
  );
}
