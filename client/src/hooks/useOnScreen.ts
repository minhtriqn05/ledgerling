import { useEffect, useState, type RefObject } from 'react';

// Whether an element is in the window. margin: how much of the window does not count, as in IntersectionObserver ("-30% 0px").
//   const ref = useRef(null);   const seen = useOnScreen(ref);
// For what is far down on a page: it is asked for a little before it can be seen
export const NEAR = '10% 0px';

export function useOnScreen(ref: RefObject<Element | null>, margin = '-30% 0px') {
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === 'undefined') return undefined;
    // The last entry is the newest: a fast scroll can bring several at once
    const observer = new IntersectionObserver((entries) => setSeen(entries.at(-1)!.isIntersecting), { rootMargin: margin });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref, margin]);

  return seen;
}
