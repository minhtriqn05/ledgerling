import { useEffect, useState, type RefObject } from 'react';

// True while the end of a scrolling box is out of sight. endRef: a mark behind the last thing in the box.
export function useMoreBelow(boxRef: RefObject<Element | null>, endRef: RefObject<Element | null>) {
  const [more, setMore] = useState(false);

  useEffect(() => {
    // jsdom has no IntersectionObserver
    if (!window.IntersectionObserver) return undefined;
    const observer = new IntersectionObserver((entries) => setMore(!entries.at(-1)!.isIntersecting), {
      root: boxRef.current,
      rootMargin: '4px', // a zoomed page scrolls by parts of a pixel and can stop just before the end
    });
    observer.observe(endRef.current!);
    return () => observer.disconnect();
  }, [boxRef, endRef]);

  return more;
}
