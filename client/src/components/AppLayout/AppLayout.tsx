import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.tsx';
import { SocketProvider } from '../../context/SocketContext.tsx';
import { navItems } from '../../config/navItems.ts';
import { useLiveAnswers } from '../../data/useLiveAnswers.ts';
import { useHotkeys } from '../../hooks/useHotkeys.ts';
import { NARROW_SCREEN, useMediaQuery } from '../../hooks/useMediaQuery.ts';
import { useTour } from '../../hooks/useTour.ts';
import type { EntryOptions } from '../Entry/useEntry.ts';
import { lazyDialogs } from '../Dialog/lazyDialogs.tsx';
import { lazyPart } from '../LazyPart/lazyPart.tsx';
import PullToRefresh from '../PullToRefresh/PullToRefresh.tsx';
import { placeOf } from '../Scene/places.ts';
import Scene from '../Scene/Scene.tsx';
import StatusPill from '../StatusPill/StatusPill.tsx';
import type { AppOutlet } from './appOutlet.ts';
import BottomBar from './BottomBar.tsx';
import Menu from './Menu.tsx';
import PageArea from './PageArea.tsx';
import { useOutboxSender } from './useOutboxSender.ts';
import { useAppBadge } from './useAppBadge.ts';
import { usePushDevice } from './usePushDevice.ts';
import { useSharedDialogs } from './useSharedDialogs.ts';
import styles from './AppLayout.module.css';

const SharedDialogs = lazyDialogs(() => import('./SharedDialogs.tsx'));
const Tour = lazyPart(() => import('../Tour/Tour.tsx'));

// What every signed-in page shares: the valley behind it, the menu over it (and a bar at the bottom of a phone), the dialogs that open
// from everywhere with their keys (useSharedDialogs), G and a letter for each page, the guided tour and "Session expired".
// SocketProvider opens the real-time connection; this layout is only on screen for a signed-in user.
export default function AppLayout() {
  useOutboxSender();
  return (
    <SocketProvider>
      <Layout />
    </SocketProvider>
  );
}

function Layout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const narrow = useMediaQuery(NARROW_SCREEN);
  const { user, sessionExpired } = useAuth();
  const dialogs = useSharedDialogs();
  const { open } = dialogs;
  const openEntry = (options?: EntryOptions) => open('entry', { ...options });
  const openNew = () => openEntry();
  const openDetails: AppOutlet['openDetails'] = (transaction, onShow) => open('details', { transaction, onShow });
  const openMore = () => open('more');
  const tour = useTour();
  useLiveAnswers();
  useAppBadge();
  usePushDevice();
  // AdminRoute sends everybody else away from the page of the admins
  useHotkeys(Object.fromEntries(navItems.map(({ letter, path }) => [`g ${letter}`, () => navigate(path)])));

  return (
    <>
      <Scene place={placeOf(pathname)} />
      <Menu user={user} onSearch={() => open('palette')} onQuickAdd={openNew} onMore={openMore} />
      <main id="main" className={styles.main}>
        <PageArea
          openEntry={openEntry}
          openDetails={openDetails}
          openAvatar={() => open('avatar')}
          openShortcuts={() => open('shortcuts')}
          startTour={tour.start}
        />
      </main>
      {narrow && <BottomBar onQuickAdd={openNew} onMore={openMore} />}

      <StatusPill onDecide={() => open('problems')} />
      {narrow && <PullToRefresh />}
      <SharedDialogs wanted={dialogs.any || sessionExpired} dialogs={dialogs} />
      {tour.open && <Tour wanted onFail={tour.cancel} onClose={tour.finish} />}
    </>
  );
}
