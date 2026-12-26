import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../context/ThemeContext.jsx';
import { cssVar } from '../../utils/cssVar.js';
import { formatCompact } from '../../utils/format.js';
import ChartTooltip from '../../components/Chart/ChartTooltip.jsx';
import { TOOLTIP_PROPS, axisTick, useChartAnimation } from '../../components/Chart/chartParts.js';
import styles from './MonthCapsules.module.css';

// One capsule, with a small bright dash near its top when there is room: the mark of the Ledgerling charts.
function Capsule({ x, y, width, height, fill }) {
  if (!height || height <= 0) return null;
  const radius = Math.min(width / 2, 16);
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} rx={radius} ry={radius} fill={fill} />
      {height > radius * 2 + 8 && width > 22 && (
        <rect x={x + width / 2 - 7} y={y + 9} width={14} height={3} rx={1.5} className={styles.capsuleMark} />
      )}
    </g>
  );
}

// The chart of MonthlyExpenseChart, in the style of docs/ui-style.md §9: tall capsules on a track, the amount above each one.
// The selected month is lit with the aurora.
export default function MonthCapsules({ data, selected, tooltipActive }) {
  useTheme(); // the colors below are read from the CSS variables, so draw again when the theme changes
  const { t } = useTranslation();
  const animation = useChartAnimation('dashboard-months', data);
  const biggest = Math.max(...data.map((d) => d.expense), 1);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 22, right: 0, bottom: 0, left: 0 }} barCategoryGap="20%">
        <defs>
          <linearGradient id="dashboard-selected-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={cssVar('--chart-highlight-from')} />
            <stop offset="100%" stopColor={cssVar('--chart-highlight-to')} />
          </linearGradient>
        </defs>
        <XAxis dataKey="label" axisLine={false} tickLine={false} tickMargin={10} interval={0} tick={axisTick()} />
        {/* A month that took back more savings than it spent is below 0. Without allowDataOverflow the axis would grow
            down to it and every other capsule would leave the bottom of its track. */}
        <YAxis hide domain={[0, biggest]} allowDataOverflow />
        <Tooltip {...TOOLTIP_PROPS} active={tooltipActive} cursor={false} content={<ChartTooltip />} />
        <Bar
          dataKey="expense"
          name={t('common.expense')}
          maxBarSize={64}
          shape={<Capsule />}
          background={{ fill: cssVar('--chart-bar-track'), radius: 16 }}
          {...animation}
        >
          {data.map((d) => (
            <Cell key={d.month} fill={d.month === selected ? 'url(#dashboard-selected-fill)' : cssVar('--chart-bar')} />
          ))}
          <LabelList
            dataKey="expense"
            position="top"
            offset={8}
            formatter={(value) => (value > 0 ? formatCompact(value) : '')}
            fill={cssVar('--color-text-secondary')}
            fontSize={12}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
