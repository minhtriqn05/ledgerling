import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BreadcrumbProvider } from '../../context/BreadcrumbContext.jsx';
import { NotificationsProvider } from '../../context/NotificationsContext.jsx';
import { SocketProvider } from '../../context/SocketContext.jsx';
import { useHotkeys } from '../../hooks/useHotkeys.js';
import { NARROW_SCREEN, TABLET_SCREEN, useMediaQuery } from '../../hooks/useMediaQuery.js';
import { useSpotlight } from '../../hooks/useSpotlight.js';
import { useStoredBoolean } from '../../hooks/useStoredBoolean.js';
import { useTour } from '../../hooks/useTour.js';
import ApiStatus from '../ApiStatus/ApiStatus.jsx';
import Breadcrumbs from '../Breadcrumbs/Breadcrumbs.jsx';
import OfflineBanner from '../OfflineBanner/OfflineBanner.jsx';
import QuickAddButton from '../QuickAdd/QuickAddButton.jsx';
import Tour from '../Tour/Tour.jsx';
import PageArea from './PageArea.jsx';
import SharedDialogs from './SharedDialogs.jsx';
import Sidebar from './Sidebar.jsx';
import TopBar from './TopBar.jsx';
import { useSharedDialogs } from './useSharedDialogs.js';
import styles from './AppLayout.module.css';

const SIDEBAR_KEY = 'ledgerling.sidebarCollapsed';

// Shared layout for signed-in pages. On wide screens: a dark floating sidebar on the left, and a top bar over the page with
// the breadcrumb, the search, the theme and the bell. Below 768px: one floating bar with the logo, the bell and a menu button.
// It also holds what every signed-in page shares: the "+" button / N key (Quick add), the shortcuts / and ? and [,
// the command palette (Ctrl+K), the guided tour and the "Session expired" dialog.

// The bell needs the number of unread notifications, which lives in NotificationsProvider.
// SocketProvider opens the real-time connection; this layout is only on screen for a signed-in user.
export default function AppLayout() {
  return (
    <SocketProvider>
      <NotificationsProvider>
        <BreadcrumbProvider>
          <Layout />
        </BreadcrumbProvider>
      </NotificationsProvider>
    </SocketProvider>
  );
}

function Layout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const narrow = useMediaQuery(NARROW_SCREEN);
  const [collapsedChoice, setCollapsedChoice] = useStoredBoolean(SIDEBAR_KEY);
  const collapsed = collapsedChoice && !narrow; // a phone has the top bar instead of a sidebar
  const fold = () => setCollapsedChoice((value) => !value);
  // The breadcrumb goes above the page, as on a phone, where the top bar has no room for it: a phone, or a tablet with
  // the sidebar open (it was cut to "R… › M…" there). A tablet with the sidebar closed keeps it in the top bar.
  const tablet = useMediaQuery(TABLET_SCREEN);
  const crumbsInPage = narrow || (tablet && !collapsed);
  const [menuOpen, setMenuOpen] = useState(false); // only matters on narrow screens
  const [pageKey, setPageKey] = useState(0);
  const dialogs = useSharedDialogs();
  const tour = useTour();
  useSpotlight();

  // "/" jumps to the search box of the Transactions page (and opens that page first if it is not the one shown)
  function focusSearch() {
    const input = document.querySelector('[data-hotkey-search]');
    if (input) input.focus();
    else navigate('/transactions', { state: { focusSearch: true } });
  }
  useHotkeys({ '/': focusSearch, '[': fold });

  function openPalette() {
    setMenuOpen(false);
    dialogs.show('palette');
  }

  function closeTour() {
    tour.finish();
    if (narrow) setMenuOpen(false);
  }

  return (
    <div className={`${styles.layout} ${collapsed ? styles.collapsed : ''}`} data-sidebar={collapsed ? 'collapsed' : 'open'}>
      <Sidebar
        narrow={narrow}
        collapsed={collapsed}
        onFold={fold}
        menuOpen={menuOpen}
        onMenuChange={setMenuOpen}
        onSearch={openPalette}
        onShortcuts={() => dialogs.show('shortcuts')}
        onTour={tour.start}
      />

      <div className={styles.body}>
        {!narrow && <TopBar showCrumbs={!crumbsInPage} onSearch={openPalette} />}
        <main id="main" className={styles.main}>
          <OfflineBanner />
          {crumbsInPage && <Breadcrumbs />}
          <PageArea reloadKey={pageKey} />
        </main>
        <footer className={styles.footer}>
          <ApiStatus />
          <button type="button" className={styles.shortcutsLink} onClick={() => dialogs.show('shortcuts')}>
            <kbd>?</kbd> {t('shortcuts.title')}
          </button>
        </footer>
      </div>

      <QuickAddButton onClick={() => dialogs.show('quickAdd')} />
      <SharedDialogs {...dialogs} onAdded={() => setPageKey((key) => key + 1)} />
      {tour.open && <Tour onClose={closeTour} menuOpen={menuOpen} onStepChange={(step) => narrow && setMenuOpen(Boolean(step.inMenu))} />}
    </div>
  );
}
