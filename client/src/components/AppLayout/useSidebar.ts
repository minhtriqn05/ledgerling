import { useState } from 'react';
import { NARROW_SCREEN, TABLET_SCREEN, useMediaQuery } from '../../hooks/useMediaQuery.ts';
import { useStoredBoolean } from '../../hooks/useStoredBoolean.ts';

const SIDEBAR_KEY = 'ledgerling.sidebarCollapsed';
// A tablet remembers its own choice and starts folded: open, the sidebar would take a third of the width
const TABLET_KEY = 'ledgerling.sidebarCollapsedOnTablet';

// How the menu stands next to the page: a sidebar that somebody can fold, or on a phone (narrow) a bar at the top with a
// menu that opens over the page
export function useSidebar() {
  const narrow = useMediaQuery(NARROW_SCREEN);
  const tablet = useMediaQuery(TABLET_SCREEN);
  const onWideScreen = useStoredBoolean(SIDEBAR_KEY);
  const onTablet = useStoredBoolean(TABLET_KEY, true);
  const [folded, setFolded] = tablet ? onTablet : onWideScreen;
  const collapsed = folded && !narrow;
  const [menuOpen, setMenuOpen] = useState(false); // only matters on narrow screens

  return {
    narrow,
    collapsed,
    fold: () => setFolded((value) => !value),
    // The breadcrumb goes above the page where the top bar has no room for it: on a phone, or on a tablet with the sidebar
    // open (it was cut to "R… › M…" there). A tablet with the sidebar closed keeps it in the top bar.
    crumbsInPage: narrow || (tablet && !collapsed),
    menuOpen,
    setMenuOpen,
  };
}
