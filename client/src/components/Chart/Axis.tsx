import styles from './Axis.module.css';

// The amounts on the left of a chart, and the lines across it at the same heights. ticks: from utils/axisSteps.ts.
// Both take their height from the chart.
interface AxisProps {
  ticks: number[];
  format: (tick: number) => string;
}

export function Axis({ ticks, format }: AxisProps) {
  return (
    <div className={styles.axis} aria-hidden="true">
      {ticks.map((tick) => (
        <span key={tick}>{format(tick)}</span>
      ))}
    </div>
  );
}

export function GridLines({ ticks }: Pick<AxisProps, 'ticks'>) {
  return (
    <div className={styles.grid} aria-hidden="true">
      {ticks.map((tick) => (
        <i key={tick} />
      ))}
    </div>
  );
}
