import { useTranslation } from 'react-i18next';
import type { MonthlyReport, YearlyReport } from '../../api/types.ts';
import ChartPlace from '../../components/Chart/ChartPlace.tsx';
import Legend from '../../components/Chart/Legend.tsx';
import LinePlot, { type Line } from '../../components/Chart/LinePlot.tsx';
import Plot from '../../components/Chart/Plot.tsx';
import TurnedChart from '../../components/Chart/TurnedChart.tsx';
import { useGrowsIn } from '../../components/Chart/useGrowsIn.ts';
import { amountSteps } from '../../utils/axisSteps.ts';
import { formatCompact, formatVnd } from '../../utils/format.ts';
import { daySpending, formatLongDay, isAhead } from '../../utils/reports.ts';
import { formatMonth, formatMonthShort, formatMonthTitle, shiftMonth, todayInput } from '../../utils/vnDate.ts';
import ChartNumbers from './ChartNumbers.tsx';
import styles from './ReportCharts.module.css';

// The two charts of the Reports page, in the style of docs/ui-style.md §9: a smooth line with a fading fill, and capsule
// bars, both with the period before to compare with. What they share with the other charts is in components/Chart/. While the
// report loads only their places are there. A phone that is turned shows them on the whole screen (TurnedChart).

const DAYS_BETWEEN_NAMES = 5;

// What went out on every day of one month (daySpending) as a line, and the month before as a thin one. The line ends today: a
// line on the ground for the days after it would say that nothing was spent on them.
// report: undefined while it loads. previousDailyExpense is missing for some minutes after a deploy, when the API can be older
// than the app.
interface DailyExpenseChartProps {
  month: string;
  dailyExpense?: MonthlyReport['dailyExpense'];
  previousDailyExpense?: MonthlyReport['previousDailyExpense'];
}

export function DailyExpenseChart({ month, dailyExpense, previousDailyExpense = [] }: DailyExpenseChartProps) {
  const { t } = useTranslation();
  if (!dailyExpense) return <ChartPlace className={styles.chart} />;

  const spent = dailyExpense.map((day) => (isAhead(day.date, daySpending(day)) ? null : daySpending(day)));
  // A shorter month before has no 31st
  const before = dailyExpense.map((_, index) => previousDailyExpense[index] ?? null);
  const lines: Line[] = [{ name: formatMonthShort(month), color: 'var(--color-expense)', values: spent }];
  if (before.some(Boolean)) lines.push({ name: formatMonthShort(shiftMonth(month, -1)), color: 'var(--chart-axis)', values: before, faint: true });
  const amounts = lines.flatMap(({ values }) => values.map((value) => value ?? 0));
  const titles = dailyExpense.map(({ date }) => formatLongDay(date));
  const label = t('reports.dailyChartLabel', { month: formatMonth(month) });

  return (
    <>
      <TurnedChart title={formatMonthTitle(month)}>
        <LinePlot
          id="report-days"
          className={styles.chart}
          label={label}
          lines={lines}
          titles={titles}
          names={titles.map((_, index) => (index % DAYS_BETWEEN_NAMES === 0 ? String(index + 1) : ''))}
          ticks={amountSteps(Math.max(...amounts))}
          format={formatVnd}
          formatTick={formatCompact}
          start={Math.max(dailyExpense.findIndex(({ date }) => date === todayInput()), 0)}
        />
      </TurnedChart>
      {lines.length > 1 && <Legend aria-hidden="true" items={lines.map(({ name, color }) => ({ key: name, name, color }))} />}
      <ChartNumbers label={label} lines={lines} titles={titles} format={formatVnd} />
    </>
  );
}

// One month of the yearly chart: two capsules, and a dash where the expense of that month was a year earlier.
// A month that took back more savings than it spent has an expense below 0: no capsule (the card and the table have its number).
function MonthBars({ month, top }: { month: YearlyReport['months'][number]; top: number }) {
  const height = (amount: number) => `${(Math.max(amount, 0) / top) * 100}%`;
  return (
    <span className={styles.pair}>
      <i className={styles.income} style={{ height: height(month.income) }} />
      <i className={styles.expense} style={{ height: height(month.expense) }} />
      {month.previousExpense > 0 && <b style={{ bottom: height(month.previousExpense) }} />}
    </span>
  );
}

// Income and expense of the 12 months of a year. months: undefined while the report loads.
export function YearlyChart({ months, year }: { months?: YearlyReport['months']; year: string }) {
  const { t } = useTranslation();
  const grows = useGrowsIn('report-months');
  if (!months) return <ChartPlace className={styles.chart} />;

  const ticks = amountSteps(Math.max(...months.flatMap(({ income, expense, previousExpense }) => [income, expense, previousExpense || 0])));
  const readings = months.map(({ month, income, expense, previousExpense }) => ({
    title: formatMonthTitle(month),
    rows: [
      { name: t('common.income'), value: formatVnd(income), color: 'var(--color-income)' },
      { name: t('common.expense'), value: formatVnd(expense), color: 'var(--color-expense)' },
      ...(previousExpense ? [{ name: t('reports.expenseOf', { year: Number(year) - 1 }), value: formatVnd(previousExpense) }] : []),
    ],
  }));

  return (
    <TurnedChart title={year}>
      <Plot
        className={styles.chart}
        label={t('reports.yearlyChartLabel', { year })}
        readings={readings}
        names={months.map(({ month }) => formatMonthShort(month))}
        thinNames
        ticks={ticks}
        formatTick={formatCompact}
      >
        {(at) => (
          <div className={`${styles.months} ${grows ? styles.grows : ''}`} aria-hidden="true">
            {months.map((month, index) => (
              <span key={month.month} className={index === at ? styles.shown : undefined}>
                <MonthBars month={month} top={ticks.at(-1)!} />
              </span>
            ))}
          </div>
        )}
      </Plot>
    </TurnedChart>
  );
}

// Small legend for the yearly chart, shown in the card header. year: the one before, when the chart has something of it.
export function YearlyLegend({ before }: { before?: number }) {
  const { t } = useTranslation();
  const items = [
    { key: 'income', name: t('common.income'), color: 'var(--color-income)' },
    { key: 'expense', name: t('common.expense'), color: 'var(--color-expense)' },
  ];
  if (before) items.push({ key: 'before', name: t('reports.expenseOf', { year: before }), color: 'var(--chart-axis)' });
  return <Legend aria-hidden="true" items={items} />;
}
