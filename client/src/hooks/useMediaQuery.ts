import { useCallback, useSyncExternalStore } from 'react';

// The width where the pages move from the menu to a bar at the bottom (the same number as the media queries in Menu.module.css)
export const NARROW_SCREEN = '(max-width: 960px)';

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
