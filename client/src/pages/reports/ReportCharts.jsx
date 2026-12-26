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
import { useReducedMotion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../context/ThemeContext.jsx';
import { cssVar } from '../../utils/cssVar.js';
import { formatCompact } from '../../utils/format.js';
import { daySpending, formatLongDay } from '../../utils/reports.js';
import { formatMonth, formatMonthShort } from '../../utils/vnDate.js';
import { ChartTooltip, TOOLTIP_PROPS, niceTicks, useTapAway } from '../dashboard/DashboardCharts.jsx';
import styles from './ReportCharts.module.css';

// The two charts of the Reports page, in the style of docs/ui-style.md §9:
// a smooth line with a fading fill, a hairline horizontal grid, round axis steps, a tooltip card, capsule bars.
// Recharts draws SVG, which needs real color values, so colors are read from tokens.css with cssVar().

const axisTick = () => ({ fill: cssVar('--chart-axis'), fontSize: cssVar('--font-size-xs') });

// The tooltip card with the long name of the day or the month as its title
function FullLabelTooltip(props) {
  return <ChartTooltip {...props} label={props.payload?.[0]?.payload.fullLabel} />;
}

// What went out on every day of one month (daySpending) as a smooth line over a soft fill.
// dailyExpense: [{ date: 'YYYY-MM-DD', total, saving }], one entry per day (the monthly report sends them all).
export function DailyExpenseChart({ dailyExpense, month }) {
  useTheme(); // the colors below are read from the CSS variables, so draw again when the theme changes
  const { t } = useTranslation();
  const animate = !useReducedMotion();
  const data = dailyExpense.map((d) => ({
    day: Number(d.date.slice(8, 10)),
    fullLabel: formatLongDay(d.date),
    expense: daySpending(d),
  }));
  const ticks = niceTicks(Math.max(...data.map((d) => d.expense)));
  const color = cssVar('--color-expense');
  const grid = cssVar('--chart-grid');
  const [chartRef, tooltipActive] = useTapAway();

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
          <YAxis
            axisLine={false}
            tickLine={false}
            // Wide enough for the longest label in every language ("7,5 Mio." in Deutsch); "auto" measured too narrow
            width={64}
            ticks={ticks}
            domain={[0, ticks[ticks.length - 1]]}
            tick={axisTick()}
            tickFormatter={formatCompact}
          />
          <Tooltip {...TOOLTIP_PROPS} active={tooltipActive} cursor={{ stroke: grid }} content={<FullLabelTooltip />} />
          <Area
            type="monotone"
            dataKey="expense"
            name={t('common.expense')}
            isAnimationActive={animate}
            animationDuration={500}
            animationEasing="ease-out"
            stroke={color}
            strokeWidth={2}
            fill="url(#report-daily-fill)"
            dot={false}
            activeDot={{ r: 5, stroke: cssVar('--color-surface'), strokeWidth: 2, fill: color }}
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
  const animate = !useReducedMotion();
  const data = months.map((m) => ({ ...m, label: formatMonthShort(m.month), fullLabel: formatMonth(m.month) }));
  const ticks = niceTicks(Math.max(...data.map((d) => Math.max(d.income, d.expense))));
  const [chartRef, tooltipActive] = useTapAway();

  return (
    <div ref={chartRef} className={styles.chart} role="img" aria-label={t('reports.yearlyChartLabel', { year })}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} barCategoryGap="25%" barGap={3}>
          <CartesianGrid vertical={false} stroke={cssVar('--chart-grid')} />
          {/* All 12 months when they fit; on a phone every other label is skipped instead of overlapping */}
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tickMargin={10}
            interval="preserveStartEnd"
            minTickGap={4}
            tick={axisTick()}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={64}
            ticks={ticks}
            domain={[0, ticks[ticks.length - 1]]}
            allowDataOverflow
            tick={axisTick()}
            tickFormatter={formatCompact}
          />
          <Tooltip {...TOOLTIP_PROPS} active={tooltipActive} cursor={false} content={<FullLabelTooltip />} />
          <Bar
            dataKey="income"
            name={t('common.income')}
            fill={cssVar('--color-income')}
            maxBarSize={12}
            radius={999}
            isAnimationActive={animate}
            animationDuration={500}
            animationEasing="ease-out"
          />
          <Bar
            dataKey="expense"
            name={t('common.expense')}
            fill={cssVar('--color-expense')}
            maxBarSize={12}
            radius={999}
            isAnimationActive={animate}
            animationDuration={500}
            animationEasing="ease-out"
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Small legend for the yearly chart, shown in the card header
export function YearlyLegend() {
  const { t } = useTranslation();

  return (
    <ul className={styles.legend} aria-hidden="true">
      <li>
        <i className={`${styles.legendDot} ${styles.incomeDot}`} /> {t('common.income')}
      </li>
      <li>
        <i className={`${styles.legendDot} ${styles.expenseDot}`} /> {t('common.expense')}
      </li>
    </ul>
  );
}
