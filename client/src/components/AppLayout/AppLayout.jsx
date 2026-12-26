import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext.jsx';
import { BreadcrumbProvider } from '../../context/BreadcrumbContext.jsx';
import { SocketProvider } from '../../context/SocketContext.jsx';
import { useLiveAnswers } from '../../data/useLiveAnswers.js';
import { useHotkeys } from '../../hooks/useHotkeys.js';
import { useSpotlight } from '../../hooks/useSpotlight.js';
import { useTour } from '../../hooks/useTour.js';
import ApiStatus from '../ApiStatus/ApiStatus.jsx';
import Breadcrumbs from '../Breadcrumbs/Breadcrumbs.jsx';
import { lazyDialogs } from '../Dialog/lazyDialogs.jsx';
import { lazyPart } from '../LazyPart/lazyPart.jsx';
import OfflineBanner from '../OfflineBanner/OfflineBanner.jsx';
import QuickAddButton from '../QuickAdd/QuickAddButton.jsx';
import UpdatingPill from '../UpdatingPill/UpdatingPill.jsx';
import PageArea from './PageArea.jsx';
import Sidebar from './Sidebar.jsx';
import TopBar from './TopBar.jsx';
import { useLeftDeletions } from './useLeftDeletions.js';
import { useSharedDialogs } from './useSharedDialogs.js';
import { useSidebar } from './useSidebar.js';
import styles from './AppLayout.module.css';

const SharedDialogs = lazyDialogs(() => import('./SharedDialogs.jsx'));
const Tour = lazyPart(() => import('../Tour/Tour.jsx'));

// Shared layout for signed-in pages. On wide screens: a dark floating sidebar on the left, and a top bar over the page with
// the breadcrumb, the search, the theme and the bell. Below 768px: one floating bar with the logo, the bell and a menu button.
// It also holds what every signed-in page shares: the "+" button / N key (Quick add), the shortcuts / and ? and [,
// the command palette (Ctrl+K), the guided tour and the "Session expired" dialog.

// SocketProvider opens the real-time connection; this layout is only on screen for a signed-in user.
export default function AppLayout() {
  useLeftDeletions();
  return (
    <SocketProvider>
      <BreadcrumbProvider>
        <Layout />
      </BreadcrumbProvider>
    </SocketProvider>
  );
}

function Footer({ onShortcuts }) {
  const { t } = useTranslation();
  return (
    <footer className={styles.footer}>
      <ApiStatus />
      <button type="button" className={styles.shortcutsLink} onClick={onShortcuts}>
        <kbd>?</kbd> {t('shortcuts.title')}
      </button>
    </footer>
  );
}

// The guided tour. On a phone it opens the menu for the steps that point into it.
function LayoutTour({ tour, narrow, menuOpen, setMenuOpen }) {
  function close() {
    tour.finish();
    if (narrow) setMenuOpen(false);
  }

  if (!tour.open) return null;
  return (
    <Tour
      wanted
      onFail={tour.cancel}
      onClose={close}
      menuOpen={menuOpen}
      onStepChange={(step) => narrow && setMenuOpen(Boolean(step.inMenu))}
    />
  );
}

function Layout() {
  const navigate = useNavigate();
  const { narrow, collapsed, fold, crumbsInPage, menuOpen, setMenuOpen } = useSidebar();
  const { sessionExpired } = useAuth();
  const dialogs = useSharedDialogs();
  const { open } = dialogs;
  const openQuickAdd = () => open('quickAdd');
  const openShortcuts = () => open('shortcuts');
  const tour = useTour();
  useLiveAnswers();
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
    open('palette');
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
        onShortcuts={openShortcuts}
        onTour={tour.start}
      />

      <div className={styles.body}>
        {!narrow && <TopBar showCrumbs={!crumbsInPage} onSearch={openPalette} />}
        <main id="main" className={styles.main}>
          <OfflineBanner />
          {crumbsInPage && <Breadcrumbs />}
          <PageArea openQuickAdd={openQuickAdd} />
        </main>
        <Footer onShortcuts={openShortcuts} />
      </div>

      <UpdatingPill />
      <QuickAddButton onClick={openQuickAdd} />
      <SharedDialogs wanted={dialogs.any || sessionExpired} dialogs={dialogs} />
      <LayoutTour tour={tour} narrow={narrow} menuOpen={menuOpen} setMenuOpen={setMenuOpen} />
    </div>
  );
}
