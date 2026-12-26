import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { useTheme } from '../../context/ThemeContext.jsx';
import { cssVar } from '../../utils/cssVar.js';
import { formatNumber } from '../../utils/format.js';
import { countSteps } from '../../utils/axisSteps.js';
import ChartPlace from '../../components/Chart/ChartPlace.jsx';
import ChartTooltip from '../../components/Chart/ChartTooltip.jsx';
import { TOOLTIP_PROPS, axisTick, stepAxis, useChartAnimation } from '../../components/Chart/chartParts.js';
import { useTapAway } from '../../components/Chart/useTapAway.js';
import styles from './AdminCharts.module.css';

// A line chart of "how many per day" for the Admin page, in the style of docs/ui-style.md §9
// (smooth line, horizontal grid lines, round axis steps, a raised tooltip card).
// data: [{ label, fullLabel, count }] (see toChartData), undefined while the numbers load. color: a CSS variable such as '--chart-1'.
export default function CountLineChart({ data, name, color, ariaLabel }) {
  useTheme(); // the colors below are read from the CSS variables, so draw again when the theme changes
  const animation = useChartAnimation(`admin-days${color}`, data);
  const [chartRef, tooltipActive] = useTapAway();
  if (!data) return <ChartPlace className={styles.chart} />;

  const ticks = countSteps(Math.max(...data.map((d) => d.count), 0));
  const stroke = cssVar(color);
  const grid = cssVar('--chart-grid');

  return (
    <div ref={chartRef} className={styles.chart} role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={grid} />
          <XAxis dataKey="label" axisLine={false} tickLine={false} tickMargin={10} minTickGap={24} tick={axisTick()} />
          <YAxis {...stepAxis(ticks)} width={48} allowDecimals={false} />
          <Tooltip {...TOOLTIP_PROPS} active={tooltipActive} cursor={{ stroke: grid }} content={<ChartTooltip format={formatNumber} />} />
          <Line
            type="monotone"
            dataKey="count"
            name={name}
            stroke={stroke}
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 5, stroke: cssVar('--color-surface'), strokeWidth: 2, fill: stroke }}
            {...animation}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
