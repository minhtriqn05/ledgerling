import { useCallback, useSyncExternalStore } from 'react';

// The width where the sidebar becomes a top bar (the same number as the media queries in AppLayout.module.css)
export const NARROW_SCREEN = '(max-width: 767px)';

// A tablet: the top bar has the sidebar next to it, and with the sidebar open the search, the theme switch and the bell
// leave 100-200px for the breadcrumb, too little for a trail of two levels in some languages up to about 935px
// (AppLayout puts it above the page there)
export const TABLET_SCREEN = '(min-width: 768px) and (max-width: 959px)';

// True while the CSS media query matches, and it follows the window when it changes.
// For the few things CSS cannot do, like showing another component on a phone.
export function useMediaQuery(query: string) {
  const follow = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia?.(query);
      list?.addEventListener('change', onChange);
      return () => list?.removeEventListener('change', onChange);
    },
    [query]
  );
  // Nobody knows the screen while the build draws a page (prerender.tsx)
  return useSyncExternalStore(follow, () => Boolean(window.matchMedia?.(query)?.matches), () => false);
}
