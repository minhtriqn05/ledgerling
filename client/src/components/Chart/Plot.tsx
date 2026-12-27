import type { PointerEvent, ReactNode } from 'react';
import { Axis, GridLines } from './Axis.tsx';
import ChartCard, { type Reading } from './ChartCard.tsx';
import { useCursor } from './useCursor.ts';
import styles from './Plot.module.css';

// The frame of a chart whose points stand side by side, each in a band of the same width: the axis on the left, the lines
// across, the names below, and the card of the point somebody looks at (useCursor.ts). Nothing in it is measured: every place
// is a share of the room, so a chart that changes its size only needs the browser.
// - readings: what each point says. names: the short ones below ('' for a point without a name of its own).
// - ticks, formatTick: the axis; a chart without ticks has none.
// - children: the drawing, over the whole room. It gets the point somebody looks at, or null.
// - thinNames: on a narrow chart every second name is left out.
interface PlotProps {
  label: string;
  className?: string;
  readings: Reading[];
  names: string[];
  ticks?: number[];
  formatTick?: (tick: number) => string;
  start?: number;
  thinNames?: boolean;
  children: (at: number | null) => ReactNode;
}

export default function Plot(props: PlotProps) {
  const { label, className = '', readings, names, ticks, formatTick = String, start, thinNames = false, children } = props;
  const count = readings.length;

  function pointAt(event: PointerEvent<HTMLDivElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    return Math.min(Math.max(Math.floor(((event.clientX - left) / width) * count), 0), count - 1);
  }
  const { at, props: cursor } = useCursor(readings, { start, pointAt });

  return (
    <div className={`${styles.plot} ${ticks ? '' : styles.bare} ${className}`}>
      {ticks && <Axis ticks={ticks} format={formatTick} />}
      <div className={styles.room} aria-label={label} {...cursor}>
        {ticks && <GridLines ticks={ticks} />}
        {children(at)}
        {at !== null && <ChartCard {...readings[at]!} share={(at + 0.5) / count} />}
      </div>
      <div className={`${styles.names} ${thinNames ? styles.thin : ''}`} aria-hidden="true">
        {names.map((name, index) => (
          <span key={index}>{name}</span>
        ))}
      </div>
    </div>
  );
}
