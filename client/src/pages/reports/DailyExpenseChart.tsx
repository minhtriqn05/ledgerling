import { useTranslation } from 'react-i18next';
import type { MonthlyReport } from '../../api/types.ts';
import ChartPlace from '../../components/Chart/ChartPlace.tsx';
import Legend from '../../components/Chart/Legend.tsx';
import LinePlot, { type Line } from '../../components/Chart/LinePlot.tsx';
import TurnedChart from '../../components/Chart/TurnedChart.tsx';
import { amountSteps } from '../../utils/axisSteps.ts';
import { formatCompact, formatVnd } from '../../utils/format.ts';
import { daySpending, formatLongDay, isAhead } from '../../utils/reports.ts';
import { formatMonth, formatMonthShort, formatMonthTitle, shiftMonth, todayInput } from '../../utils/vnDate.ts';
import ChartNumbers from './ChartNumbers.tsx';
import styles from './DailyExpenseChart.module.css';

const DAYS_BETWEEN_NAMES = 5;

// What went out on every day of one month (daySpending) as a line, and the month before as a thin one. The line ends today: a
// line on the ground for the days after it would say that nothing was spent on them. A phone that is turned shows it on the whole
// screen (TurnedChart).
// report: undefined while it loads. previousDailyExpense is missing for some minutes after a deploy, when the API can be older
// than the app.
interface DailyExpenseChartProps {
  month: string;
  dailyExpense?: MonthlyReport['dailyExpense'];
  previousDailyExpense?: MonthlyReport['previousDailyExpense'];
}

export default function DailyExpenseChart({ month, dailyExpense, previousDailyExpense = [] }: DailyExpenseChartProps) {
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
