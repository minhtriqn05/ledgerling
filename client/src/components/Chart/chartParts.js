import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { cssVar } from '../../utils/cssVar.js';
import { formatCompact } from '../../utils/format.js';

// What the Recharts charts share, in the style of docs/ui-style.md §9, next to ChartTooltip and useTapAway.
// Recharts draws SVG, which needs real color values, so colors are read from tokens.css with cssVar().

export const axisTick = () => ({ fill: cssVar('--chart-axis'), fontSize: cssVar('--font-size-xs') });

// The axis on the left, spread on <YAxis>. ticks: from utils/axisSteps.js
export const stepAxis = (ticks) => ({
  axisLine: false,
  tickLine: false,
  // Wide enough for the longest label in every language ("7,5 Mio." in Deutsch); "auto" measured too narrow
  width: 64,
  ticks,
  domain: [0, ticks.at(-1)],
  tick: axisTick(),
  tickFormatter: formatCompact,
});

// The charts that grew in since the app was opened, by name
const drawn = new Set();

// Spread on <Pie>, <Bar>, <Area> or <Line>. A chart grows in the first time it is seen; when somebody comes back to its page
// it is simply there, and only numbers that change move it. For somebody who wants less motion it never moves.
// name: one for every chart of the app. data: what it draws, the same object as long as nothing changed.
export function useChartAnimation(name, data) {
  const still = useReducedMotion();
  const [firstData] = useState(data);
  const [seen] = useState(() => drawn.has(name));

  useEffect(() => {
    drawn.add(name);
  }, [name]);

  return { isAnimationActive: !still && (!seen || data !== firstData), animationDuration: 500, animationEasing: 'ease-out' };
}

// The tooltip card stands just above its chart, over the column (or the day) under the pointer, and
// never past the left or right edge of the chart: it never covers a bar, the line or the total in the middle of the
// donut. It moves at once from one column to the next (no glide) and hides when the pointer leaves the chart.
// Spread on <Tooltip>: Recharts' own box then has the size of the chart and ChartTooltip places the card in it.
export const TOOLTIP_PROPS = {
  isAnimationActive: false,
  position: { x: 0, y: 0 },
  wrapperStyle: { width: '100%', height: '100%', zIndex: 2 },
};
