import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext.tsx';
import { BreadcrumbProvider } from '../../context/BreadcrumbContext.tsx';
import { SocketProvider } from '../../context/SocketContext.tsx';
import { navItems } from '../../config/navItems.ts';
import { useLiveAnswers } from '../../data/useLiveAnswers.ts';
import { useHotkeys } from '../../hooks/useHotkeys.ts';
import { useSpotlight } from '../../hooks/useSpotlight.ts';
import { useTour } from '../../hooks/useTour.ts';
import ApiStatus from '../ApiStatus/ApiStatus.tsx';
import Breadcrumbs from '../Breadcrumbs/Breadcrumbs.tsx';
import { lazyDialogs } from '../Dialog/lazyDialogs.tsx';
import { lazyPart } from '../LazyPart/lazyPart.tsx';
import PullToRefresh from '../PullToRefresh/PullToRefresh.tsx';
import OutboxNotice from '../Outbox/OutboxNotice.tsx';
import UpdatingPill from '../UpdatingPill/UpdatingPill.tsx';
import PageArea from './PageArea.tsx';
import Sidebar from './Sidebar.tsx';
import TopBar from './TopBar.tsx';
import { useOutboxSender } from './useOutboxSender.ts';
import { useAppBadge } from './useAppBadge.ts';
import { useSharedDialogs } from './useSharedDialogs.ts';
import { useSidebar } from './useSidebar.ts';
import styles from './AppLayout.module.css';

const SharedDialogs = lazyDialogs(() => import('./SharedDialogs.tsx'));
const Tour = lazyPart(() => import('../Tour/Tour.tsx'));

// Shared layout for signed-in pages. On wide screens: a dark floating sidebar on the left, and a top bar over the page with
// the breadcrumb, the search, the theme and the bell. Below 768px: one floating bar with the logo, the bell and a menu button.
// It also holds what every signed-in page shares: the "+" button / N key (Quick add), the shortcuts / and ? and [, G and a letter,
// the command palette (Ctrl+K), the guided tour and the "Session expired" dialog.

// SocketProvider opens the real-time connection; this layout is only on screen for a signed-in user.
export default function AppLayout() {
  useOutboxSender();
  return (
    <SocketProvider>
      <BreadcrumbProvider>
        <Layout />
      </BreadcrumbProvider>
    </SocketProvider>
  );
}

function Footer({ onShortcuts }: { onShortcuts: () => void }) {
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

interface LayoutTourProps {
  tour: ReturnType<typeof useTour>;
  narrow: boolean;
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
}

// The guided tour. On a phone it opens the menu for the steps that point into it.
function LayoutTour({ tour, narrow, menuOpen, setMenuOpen }: LayoutTourProps) {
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
  useAppBadge();
  useSpotlight();

  // "/" jumps to the search box of the Transactions page (and opens that page first if it is not the one shown)
  function focusSearch() {
    const input = document.querySelector<HTMLInputElement>('[data-hotkey-search]');
    if (input) input.focus();
    else navigate('/transactions', { state: { focusSearch: true } });
  }
  // G and the letter of a page (config/navItems.ts). AdminRoute sends everybody else away from the page of the admins.
  const pageKeys = Object.fromEntries(navItems.map(({ letter, path }) => [`g ${letter}`, () => navigate(path)]));
  useHotkeys({ ...pageKeys, '/': focusSearch, '[': fold });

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
        touring={tour.open}
        onMenuChange={setMenuOpen}
        onQuickAdd={openQuickAdd}
        onSearch={openPalette}
        onShortcuts={openShortcuts}
        onTour={tour.start}
        onLogout={(leave) => open('logout', { leave })}
      />

      <div className={styles.body}>
        {!narrow && <TopBar showCrumbs={!crumbsInPage} onQuickAdd={openQuickAdd} onSearch={openPalette} />}
        <main id="main" className={styles.main}>
          <OutboxNotice onDecide={() => open('problems')} />
          {crumbsInPage && <Breadcrumbs />}
          <PageArea openQuickAdd={openQuickAdd} />
        </main>
        <Footer onShortcuts={openShortcuts} />
      </div>

      <UpdatingPill />
      {narrow && <PullToRefresh />}
      <SharedDialogs wanted={dialogs.any || sessionExpired} dialogs={dialogs} />
      <LayoutTour tour={tour} narrow={narrow} menuOpen={menuOpen} setMenuOpen={setMenuOpen} />
    </div>
  );
}
