import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../context/ThemeContext.jsx';
import { cssVar } from '../../utils/cssVar.js';
import { amountSteps } from '../../utils/axisSteps.js';
import { daySpending, formatLongDay, isAhead } from '../../utils/reports.js';
import { formatMonth, formatMonthShort, formatMonthTitle } from '../../utils/vnDate.js';
import ChartPlace from '../../components/Chart/ChartPlace.jsx';
import ChartTooltip from '../../components/Chart/ChartTooltip.jsx';
import Legend from '../../components/Chart/Legend.jsx';
import { TOOLTIP_PROPS, axisTick, stepAxis, useChartAnimation } from '../../components/Chart/chartParts.js';
import { useTapAway } from '../../components/Chart/useTapAway.js';
import styles from './ReportCharts.module.css';

// The two charts of the Reports page, in the style of docs/ui-style.md §9:
// a smooth line with a fading fill, a hairline horizontal grid, round axis steps, a tooltip card, capsule bars.
// What they share with the charts of the other pages is in components/Chart/. While the report loads (dailyExpense or months
// is undefined) only their places are there.

// What went out on every day of one month (daySpending) as a smooth line over a soft fill. The line ends today: a line on the
// ground for the days after it would say that nothing was spent on them.
// dailyExpense: [{ date: 'YYYY-MM-DD', total, saving }], one entry per day (the monthly report sends them all).
export function DailyExpenseChart({ dailyExpense, month }) {
  useTheme(); // the colors below are read from the CSS variables, so draw again when the theme changes
  const { t } = useTranslation();
  const animation = useChartAnimation('report-days', dailyExpense);
  const [chartRef, tooltipActive] = useTapAway();
  if (!dailyExpense) return <ChartPlace className={styles.chart} />;

  const data = dailyExpense.map((d) => ({
    day: Number(d.date.slice(8, 10)),
    fullLabel: formatLongDay(d.date),
    expense: isAhead(d.date, daySpending(d)) ? null : daySpending(d),
  }));
  // On the 1st there is no line yet, only a point
  const isPoint = data.filter((d) => d.expense !== null).length === 1;
  const ticks = amountSteps(Math.max(...data.map((d) => d.expense)));
  const color = cssVar('--color-expense');
  const grid = cssVar('--chart-grid');

  return (
    <div ref={chartRef} className={styles.chart} role="img" aria-label={t('reports.dailyChartLabel', { month: formatMonth(month) })}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="report-daily-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={grid} />
          <XAxis dataKey="day" axisLine={false} tickLine={false} tickMargin={10} interval={4} tick={axisTick()} />
          <YAxis {...stepAxis(ticks)} />
          <Tooltip {...TOOLTIP_PROPS} active={tooltipActive} cursor={{ stroke: grid }} content={<ChartTooltip />} />
          <Area
            type="monotone"
            dataKey="expense"
            name={t('common.expense')}
            stroke={color}
            strokeWidth={2}
            fill="url(#report-daily-fill)"
            dot={isPoint && { r: 3, fill: color }}
            activeDot={{ r: 5, stroke: cssVar('--color-surface'), strokeWidth: 2, fill: color }}
            {...animation}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// Income and expense of the 12 months of a year as pairs of capsule bars. A month that took back more savings than it
// spent has an expense below 0: allowDataOverflow keeps the bottom of the chart at 0, so it has no bar (the card and the
// table give its number).
// months: [{ month: 'YYYY-MM', income, expense }]
export function YearlyChart({ months, year }) {
  useTheme(); // the colors below are read from the CSS variables, so draw again when the theme changes
  const { t } = useTranslation();
  const animation = useChartAnimation('report-months', months);
  const [chartRef, tooltipActive] = useTapAway();
  if (!months) return <ChartPlace className={styles.chart} />;

  const data = months.map((m) => ({ ...m, label: formatMonthShort(m.month), fullLabel: formatMonthTitle(m.month) }));
  const ticks = amountSteps(Math.max(...data.map((d) => Math.max(d.income, d.expense))));

  return (
    <div ref={chartRef} className={styles.chart} role="img" aria-label={t('reports.yearlyChartLabel', { year })}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} barCategoryGap="25%" barGap={3}>
          <CartesianGrid vertical={false} stroke={cssVar('--chart-grid')} />
          {/* All 12 months when they fit; on a phone some labels are skipped instead of overlapping */}
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tickMargin={10}
            interval="equidistantPreserveEnd"
            minTickGap={4}
            tick={axisTick()}
          />
          <YAxis {...stepAxis(ticks)} allowDataOverflow />
          <Tooltip {...TOOLTIP_PROPS} active={tooltipActive} cursor={false} content={<ChartTooltip />} />
          <Bar dataKey="income" name={t('common.income')} fill={cssVar('--color-income')} maxBarSize={12} radius={999} {...animation} />
          <Bar dataKey="expense" name={t('common.expense')} fill={cssVar('--color-expense')} maxBarSize={12} radius={999} {...animation} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Small legend for the yearly chart, shown in the card header
export function YearlyLegend() {
  const { t } = useTranslation();

  return (
    <Legend
      aria-hidden="true"
      items={[
        { key: 'income', name: t('common.income'), color: 'var(--color-income)' },
        { key: 'expense', name: t('common.expense'), color: 'var(--color-expense)' },
      ]}
    />
  );
}
