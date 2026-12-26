import { useLayoutEffect, useRef } from 'react';
import { cssVar } from '../../utils/cssVar.ts';
import { tooltipLeft } from '../../utils/chartTooltip.ts';
import styles from './ChartCard.module.css';

// The bar that stays at the top of the window (the top bar of a phone or of a wide screen) and what it covers
const coveredTop = () => parseFloat(cssVar('--topbar-height')) + parseFloat(cssVar('--frame-gap')) + 8;

// What one point of a chart says: the day or the month, and its numbers as they are read
export interface Reading {
  title: string;
  rows: { name: string; value: string; color?: string }[];
}

interface ChartCardProps extends Reading {
  share?: number;
}

// The card with the numbers of the point somebody looks at. It stands just above its chart, over the point, and never past the
// left or right edge: it covers no bar, no line and no total. It is there at once, without a glide from the point before.
// share: where the point is, from 0 (left) to 1 (right); without it the card is over the middle (the ring).
// It places itself in the nearest box with a position. The words are read by the chart itself (useCursor.ts).
export default function ChartCard({ title, rows, share }: ChartCardProps) {
  const ref = useRef<HTMLDivElement>(null);

  // Measured after every render, because each one can bring other words, and before the browser paints, so the card is never
  // seen at a wrong place. The place goes straight to the element: as a state it would draw the card a second time.
  useLayoutEffect(() => {
    const card = ref.current;
    const frame = card?.offsetParent;
    if (!card || !frame) return;
    const left = tooltipLeft(frame.clientWidth, card.offsetWidth, share === undefined ? null : share * frame.clientWidth);
    // Above the chart, unless the chart is so high in the window that the top bar would hide the card
    const inside = frame.getBoundingClientRect().top - card.offsetHeight - 4 < coveredTop();
    card.style.transform = `translateX(${left}px)`;
    card.classList.toggle(styles.inside!, inside); // a class of ChartCard.module.css
  });

  return (
    <div ref={ref} className={styles.card} data-chart-card aria-hidden="true">
      <p className={styles.label}>{title}</p>
      {rows.map(({ name, value, color }, index) => (
        <p key={index} className={styles.row}>
          {color && <span className={styles.dot} style={{ background: color }} />}
          <span>{name}</span>
          <strong>{value}</strong>
        </p>
      ))}
    </div>
  );
}
