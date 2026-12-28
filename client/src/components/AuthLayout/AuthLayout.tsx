import { Suspense, useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { getAppReady } from '../../config/pages.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useWaking } from '../../hooks/useWaking.ts';
import LoadingState from '../LoadingState/LoadingState.tsx';
import PublicBar from '../PublicBar/PublicBar.tsx';
import WakingScene from '../WakingScene/WakingScene.tsx';
import type { AuthOutlet } from './authOutlet.ts';
import styles from './AuthLayout.module.css';

// Layout for the pages in front of the app (login, register): the valley at this hour fills the window, the name and the language stand
// at the top, and the page (<Outlet />, a Doorway) has the words and the form.
export default function AuthLayout() {
  const { user } = useAuth();
  const location = useLocation();
  const [waiting, setWaiting] = useState(false);
  const waking = useWaking(waiting);
  useEffect(getAppReady, []);

  // Already signed in (or just signed in): leave the login pages.
  // Go back to the page ProtectedRoute remembered in `state.from`, otherwise to the Dashboard.
  if (user) {
    return <Navigate to={location.state?.from ?? '/'} replace />;
  }

  return (
    <main id="main" className={styles.page}>
      <WakingScene {...waking} />
      <PublicBar />
      <Suspense fallback={<LoadingState />}>
        <Outlet context={{ waking, setWaiting } satisfies AuthOutlet} />
      </Suspense>
    </main>
  );
}
