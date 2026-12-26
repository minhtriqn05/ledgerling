import { useEffect, useRef, useState } from 'react';

// A finger has no "mouse leave", so the tooltip would stay on screen after a tap on a chart. The next touch outside
// the chart hides it and a touch on the chart shows it again (a mouse leaving the chart is handled by Recharts).
//   const [chartRef, tooltipActive] = useTapAway();  <div ref={chartRef}>...<Tooltip active={tooltipActive} /></div>
export function useTapAway() {
  const ref = useRef(null);
  const [away, setAway] = useState(false);

  useEffect(() => {
    function handlePointerDown(event) {
      if (event.pointerType === 'mouse') return;
      const inside = Boolean(ref.current?.contains(event.target));
      // Only a card on screen needs hiding: any other touch outside changes nothing, so the chart is not drawn again
      // (a new render of a Recharts chart inside the touch event made the first touch of a page 60 ms long at 4x CPU)
      if (!inside && !ref.current?.querySelector('[data-chart-card]')) return;
      setAway(!inside);
    }
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => document.removeEventListener('pointerdown', handlePointerDown, true);
  }, []);

  // undefined: Recharts decides (hover, touch); false: hidden
  return [ref, away ? false : undefined];
}
