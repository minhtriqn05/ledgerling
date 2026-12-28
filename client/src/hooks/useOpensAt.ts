import { useEffect } from 'react';

const MOVES = ['wheel', 'touchstart', 'pointerdown', 'keydown'];

// Where a part begins once the page has come to rest. The sheet of a page slides up while it opens (components/Page), and the browser
// measures it on the way: scrollIntoView() went too far by what was still missing.
function topOf(part: HTMLElement) {
  let top = 0;
  for (let at: Element | null = part; at instanceof HTMLElement; at = at.offsetParent) top += at.offsetTop;
  return top - (parseFloat(getComputedStyle(part).scrollMarginTop) || 0);
}

// Opens a page at one of its parts, and keeps it there while what stands above it still arrives and makes the page longer, until
// somebody moves the page. id: of the part, or nothing for the top.
export function useOpensAt(id: string | undefined) {
  useEffect(() => {
    const part = id && document.getElementById(id);
    if (!part) return undefined;
    const go = () => window.scrollTo({ top: topOf(part), behavior: 'instant' });
    go();
    if (!window.ResizeObserver) return undefined;
    const leaving = new AbortController();
    const observer = new ResizeObserver(go);
    observer.observe(document.body);
    leaving.signal.addEventListener('abort', () => observer.disconnect());
    for (const move of MOVES) window.addEventListener(move, () => leaving.abort(), { passive: true, signal: leaving.signal });
    return () => leaving.abort();
  }, [id]);
}
