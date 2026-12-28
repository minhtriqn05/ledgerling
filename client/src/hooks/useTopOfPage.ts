import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

// The sections of Settings share one page: the names next to them must not move when another one opens
export const pageOf = (pathname: string) => (pathname.startsWith('/settings') ? '/settings' : pathname);

// A page opens at its top, as if the browser had loaded it, and not as far down as the one before was read. The way back is left to
// the browser, which remembers how far down that was. A layout effect: no frame shows the new page at the place of the old one.
export function useTopOfPage() {
  const page = pageOf(useLocation().pathname);
  const isWayBack = useNavigationType() === 'POP';
  const last = useRef(page);

  useLayoutEffect(() => {
    if (page === last.current) return;
    last.current = page;
    if (!isWayBack) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [page, isWayBack]);
}
