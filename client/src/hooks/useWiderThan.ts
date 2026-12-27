import { useLayoutEffect, useState, type RefObject } from 'react';

// Whether an element is wider than `limit` pixels, so a page can draw only the layout that fits. It is known before the
// first picture (null until then) and followed when the size changes. Without a layout (a unit test) it counts as wide.
export function useWiderThan(ref: RefObject<HTMLElement | null>, limit: number) {
  const [wider, setWider] = useState<boolean | null>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const measure = () => setWider(element.clientWidth === 0 || element.clientWidth > limit);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, limit]);

  return wider;
}
