import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type PointerEvent } from 'react';
import type { Reading } from './ChartCard.tsx';

// The point of a chart that somebody looks at: under the mouse, under the finger (which can move along the chart), or where
// the arrow keys went. The chart is one Tab stop and a slider for a screen reader, which reads the numbers of each point.
//   const cursor = useCursor(readings, { start });   <div {...cursor.props} aria-label="...">
// at: the point, or null. start: the one the keys begin with, the first otherwise. show(index | null): sets it.
// pointAt: which point an event of the mouse or of a finger is about.
interface CursorOptions {
  start?: number;
  pointAt: (event: PointerEvent<HTMLDivElement>) => number | null;
}

export function useCursor(readings: Reading[], { start = 0, pointAt }: CursorOptions) {
  const ref = useRef<HTMLDivElement>(null);
  const [wanted, show] = useState<number | null>(null);
  const last = readings.length - 1;
  // The chart can have fewer points than a moment ago: another month
  const at = wanted === null || wanted > last ? null : wanted;
  const shown = at !== null;

  // A finger has no "mouse leave": the next touch elsewhere takes the card away. Nobody listens while there is none.
  useEffect(() => {
    if (!shown) return undefined;
    function handlePointerDown(event: Event) {
      if (!ref.current?.contains(event.target as Node | null)) show(null);
    }
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => document.removeEventListener('pointerdown', handlePointerDown, true);
  }, [shown]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const from = at ?? start;
    const moves: Record<string, number> = {
      ArrowLeft: from - 1, ArrowDown: from - 1, ArrowRight: from + 1, ArrowUp: from + 1, Home: 0, End: last,
    };
    const target = moves[event.key];
    if (target !== undefined) show(Math.min(Math.max(target, 0), last));
    else if (event.key === 'Escape' && shown) show(null);
    else return;
    event.preventDefault();
  }

  // Also while a finger moves: the page scrolls up and down under it (touch-action), and sideways it goes along the points
  const point = (event: PointerEvent<HTMLDivElement>) => show(pointAt(event));
  const reading = readings[at ?? start];

  return {
    at,
    show,
    props: {
      ref,
      role: 'slider',
      tabIndex: 0,
      'aria-valuemin': 1,
      'aria-valuemax': last + 1,
      'aria-valuenow': (at ?? start) + 1,
      'aria-valuetext': reading && `${reading.title}: ${reading.rows.map(({ name, value }) => `${name} ${value}`).join(', ')}`,
      onKeyDown: handleKeyDown,
      onPointerDown: point,
      onPointerMove: point,
      onPointerLeave: (event: PointerEvent) => event.pointerType === 'mouse' && show(null),
      // A click gives the focus too, but there the mouse shows the point already
      onFocus: (event: FocusEvent<HTMLDivElement>) => event.currentTarget.matches(':focus-visible') && show(at ?? start),
      onBlur: () => show(null),
    },
  };
}
