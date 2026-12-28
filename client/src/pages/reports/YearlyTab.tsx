import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { YearlyReport } from '../../api/types.ts';
import { reportOfYear } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { formatCompact, formatShare, formatVnd } from '../../utils/format.ts';
import { currentMonth, formatMonthName } from '../../utils/vnDate.ts';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import MonthsChart from '../../components/MonthFacts/MonthsChart.tsx';
import NumberRow from '../../components/NumberRow/NumberRow.tsx';
import PageSection from '../../components/PageSection/PageSection.tsx';
import { WaitingText } from '../../components/Skeleton/Skeleton.tsx';
import SrOnly from '../../components/SrOnly/SrOnly.tsx';
import EmptyPeriod from './EmptyPeriod.tsx';
import YearTable, { type ShownMonth } from './YearTable.tsx';

// What is known of a year before its report is there: the names of its months
const monthsOf = (year: string) => Array.from({ length: 12 }, (_, index) => ({ month: `${year}-${String(index + 1).padStart(2, '0')}` }));

// "October costs the most, 13.600.000đ."
export function YearWords({ period: year }: { period: string }) {
  const { t } = useTranslation();
  const { data } = useAnswer(reportOfYear(year));
  if (!data) return '…';
  const most = data.topExpenseMonth;
  return most ? t('reports.mostOfYear', { month: formatMonthName(most.month), amount: formatVnd(most.expense) }) : t('reports.noneInYear', { year });
}

// The 12 months. This month is read first, and in another year the one with the most spending.
export function YearChart({ period: year }: { period: string }) {
  const { t } = useTranslation();
  const { data } = useAnswer(reportOfYear(year));
  const first = currentMonth().startsWith(year) ? currentMonth() : (data?.topExpenseMonth?.month ?? `${year}-12`);
  const months = data?.months ?? monthsOf(year).map((one) => ({ ...one, income: 0, expense: 0 }));
  return <MonthsChart key={data ? 'here' : 'waiting'} ofOneYear label={t('reports.yearlyChartLabel', { year })} months={months} first={first} />;
}

// How many months of the year have begun: an average over all twelve would be too low while it goes on
function monthsSoFar({ year }: YearlyReport) {
  const [thisYear, month] = currentMonth().split('-').map(Number) as [number, number];
  return thisYear === year ? month : 12;
}

function Total({ name, amount, tone, children }: { name: string; amount?: number; tone?: 'income'; children?: ReactNode }) {
  return (
    <div>
      <span>{name}</span>
      <strong data-tone={tone}>{amount === undefined ? <WaitingText /> : formatVnd(amount)}</strong>
      <small>{children}</small>
    </div>
  );
}

function YearTotals({ report }: { report?: YearlyReport }) {
  const { t } = useTranslation();
  const { income, expense, balance } = report?.totals ?? {};
  const saved = report?.months.reduce((sum, month) => sum + month.saving, 0);
  const eachMonth = (amount: number) => t('reports.eachMonth', { amount: formatCompact(amount / monthsSoFar(report!)) });
  return (
    <NumberRow label={t('reports.wholeYear')}>
      <Total name={t('reports.yearSpent')} amount={expense}>
        {report && eachMonth(expense!)}
      </Total>
      <Total name={t('reports.yearEarned')} amount={income} tone="income">
        {report && eachMonth(income!)}
      </Total>
      <Total name={t('reports.yearSaved')} amount={saved}>
        {Boolean(income) && t('reports.ofIncome', { percent: formatShare(saved!, income!) })}
      </Total>
      <Total name={t('monthFacts.left')} amount={balance}>
        {t('reports.incomeMinusExpense')}
      </Total>
    </NumberRow>
  );
}

// Below the chart of the year: its totals, and the exact numbers of every month
export default function YearlyTab({ period: year }: { period: string }) {
  const { t } = useTranslation();
  const { data: report, loading, error, reload } = useAnswer(reportOfYear(year));

  if (error) return <ErrorState message={error} onRetry={reload} />;
  // No income and no expense in any month. The totals of the year are not enough to know it: savings set aside in one
  // month and taken back in another add up to 0.
  if (report?.months.every((month) => month.income === 0 && month.expense === 0)) {
    return <EmptyPeriod title={t('reports.noneInYear', { year })} text={t('reports.emptyText')} />;
  }
  const months: ShownMonth[] = report?.months ?? monthsOf(year);
  return (
    <>
      <SrOnly role="status">{loading && t('reports.loading')}</SrOnly>
      <YearTotals report={report ?? undefined} />
      <PageSection title={t('reports.monthByMonth')}>
        <YearTable months={months} />
      </PageSection>
    </>
  );
}
