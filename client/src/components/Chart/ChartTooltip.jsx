import { useLayoutEffect, useRef } from 'react';
import { cssVar } from '../../utils/cssVar.js';
import { formatVnd } from '../../utils/format.js';
import { tooltipLeft } from '../../utils/chartTooltip.js';
import styles from './ChartTooltip.module.css';

// The bar that stays at the top of the window (the top bar of a phone or of a wide screen) and what it covers
const coveredTop = () => parseFloat(cssVar('--topbar-height')) + parseFloat(cssVar('--frame-gap')) + 8;

// Small card shown on hover or touch, placed as TOOLTIP_PROPS says. Recharts passes active, payload, label and
// coordinate (x: the middle of the column under the pointer). A point with a `fullLabel` has that as the title of its card:
// the axis has room for a short one only. center: over the middle of the chart (the donut). format: what writes the values.
// data-chart-card: useTapAway looks for it.
export default function ChartTooltip({
  active,
  payload,
  label,
  hideLabel = false,
  coordinate,
  center = false,
  format = formatVnd,
}) {
  const ref = useRef(null);

  // Measured after every render, because each one can bring other words, and before the browser paints, so the card is never
  // seen at a wrong place. The place goes straight to the element: as a state it would draw the card a second time.
  useLayoutEffect(() => {
    const card = ref.current;
    const frame = card?.offsetParent; // the box of Recharts, as big as the chart
    if (!frame) return;
    const left = tooltipLeft(frame.clientWidth, card.offsetWidth, center ? null : coordinate?.x);
    // Above the chart, unless the chart is so high in the window that the top bar would hide the card
    const inside = frame.getBoundingClientRect().top - card.offsetHeight - 4 < coveredTop();
    card.style.transform = `translateX(${left}px)`;
    card.classList.toggle(styles.inside, inside);
  });

  if (!active || !payload?.length) return null;
  return (
    <div ref={ref} className={styles.card} data-chart-card>
      {!hideLabel && <p className={styles.label}>{payload[0].payload?.fullLabel ?? label}</p>}
      {payload.map((item) => {
        const color = item.payload?.fill;
        return (
          <p key={item.name} className={styles.row}>
            {color && <span className={styles.dot} style={{ background: color }} />}
            <span>{item.name}</span>
            <strong>{format(item.value)}</strong>
          </p>
        );
      })}
    </div>
  );
}
