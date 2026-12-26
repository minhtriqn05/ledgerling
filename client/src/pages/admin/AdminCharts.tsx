import ChartPlace from '../../components/Chart/ChartPlace.tsx';
import LinePlot from '../../components/Chart/LinePlot.tsx';
import type { toChartData } from '../../utils/admin.ts';
import { countSteps } from '../../utils/axisSteps.ts';
import { formatNumber } from '../../utils/format.ts';
import styles from './AdminCharts.module.css';

const DAYS_BETWEEN_NAMES = 7;

interface CountLineChartProps {
  data: ReturnType<typeof toChartData> | undefined;
  name: string;
  color: string;
  ariaLabel: string;
}

// A line chart of "how many per day" for the Admin page.
// data: [{ label, fullLabel, count }] (see toChartData), undefined while the numbers load. color: a CSS variable such as '--chart-1'.
export default function CountLineChart({ data, name, color, ariaLabel }: CountLineChartProps) {
  if (!data) return <ChartPlace className={styles.chart} />;
  const last = data.length - 1;

  return (
    <LinePlot
      id={`admin-days${color}`}
      className={styles.chart}
      label={ariaLabel}
      lines={[{ name, color: `var(${color})`, values: data.map(({ count }) => count) }]}
      titles={data.map(({ fullLabel }) => fullLabel)}
      names={data.map(({ label }, index) => ((last - index) % DAYS_BETWEEN_NAMES === 3 ? label : ''))}
      ticks={countSteps(Math.max(...data.map(({ count }) => count), 0))}
      format={formatNumber}
      formatTick={formatNumber}
      start={last}
    />
  );
}
