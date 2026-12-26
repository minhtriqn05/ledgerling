import { useId } from 'react';
import { areaPath, linePath } from '../../utils/chartPaths.ts';
import Plot from './Plot.tsx';
import { useGrowsIn } from './useGrowsIn.ts';
import styles from './LinePlot.module.css';

// One line. values: null where it has no point (the days to come). color: any CSS color. faint: what the first line is
// compared with, thin and dashed.
export interface Line {
  name: string;
  color: string;
  values: (number | null)[];
  faint?: boolean;
}

interface LinePlotProps {
  id: string;
  label: string;
  className?: string;
  lines: Line[];
  titles: string[];
  names: string[];
  ticks: number[];
  format: (value: number) => string;
  formatTick: (tick: number) => string;
  start?: number;
}

// Where the points of a line are in a box of 100 by 100, each in the middle of its band
function pointsOf(values: Line['values'], top: number) {
  return values.flatMap((value, index) =>
    value === null ? [] : [{ x: ((index + 0.5) / values.length) * 100, y: 100 - (value / top) * 100 }]
  );
}

function LineShape({ line: { color, values, faint }, top }: { line: Line; top: number }) {
  const id = useId();
  const points = pointsOf(values, top);
  if (faint) return <path className={styles.faint} d={linePath(points)} style={{ stroke: color }} />;
  return (
    <>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" style={{ stopColor: color, stopOpacity: 0.28 }} />
        <stop offset="100%" style={{ stopColor: color, stopOpacity: 0 }} />
      </linearGradient>
      <path d={areaPath(points)} fill={`url(#${id})`} />
      <path className={styles.line} d={linePath(points)} style={{ stroke: color }} />
    </>
  );
}

// Smooth lines over the days, the first one over a soft fill. id: a name for useGrowsIn. titles: the full names of the points
// for the card, names: the short ones below. The other props: see Plot.
export default function LinePlot({ id, lines, titles, format, ticks, ...plot }: LinePlotProps) {
  const grows = useGrowsIn(id);
  const top = ticks.at(-1)!; // the steps always hold at least 0 and one more
  const readings = titles.map((title, index) => ({
    title,
    rows: lines.flatMap(({ name, color, values }) => {
      const value = values[index] ?? null;
      return value === null ? [] : [{ name, color, value: format(value) }];
    }),
  }));
  const place = (index: number, value: number) => ({
    left: `${((index + 0.5) / titles.length) * 100}%`,
    bottom: `${(value / top) * 100}%`,
  });

  return (
    <Plot readings={readings} ticks={ticks} {...plot}>
      {(at) => (
        <>
          {/* The lines come last to first, so the first one is in front */}
          <svg className={`${styles.drawing} ${grows ? styles.grows : ''}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {[...lines].reverse().map((line) => (
              <LineShape key={line.name} line={line} top={top} />
            ))}
          </svg>
          {at !== null && <i className={styles.cursor} style={{ left: `${((at + 0.5) / titles.length) * 100}%` }} />}
          {lines.map(({ name, color, values }) => {
            // On the 1st there is no line yet, only a point
            const only = values.filter((value) => value !== null).length === 1 ? values.findIndex((value) => value !== null) : null;
            const index = at ?? only;
            const value = index === null ? null : (values[index] ?? null);
            return value !== null && <i key={name} className={styles.dot} style={{ ...place(index!, value), background: color }} />;
          })}
        </>
      )}
    </Plot>
  );
}
