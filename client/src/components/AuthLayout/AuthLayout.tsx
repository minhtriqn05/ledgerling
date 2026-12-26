import { Suspense, useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getAppReady } from '../../config/pages.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useWaking } from '../../hooks/useWaking.ts';
import { daylight } from '../../utils/daylight.ts';
import LoadingState from '../LoadingState/LoadingState.tsx';
import LanguageSwitcher from '../LanguageSwitcher/LanguageSwitcher.tsx';
import Logo from '../Logo/Logo.tsx';
import WakingScene from '../WakingScene/WakingScene.tsx';
import type { AuthOutlet } from './authOutlet.ts';
import styles from './AuthLayout.module.css';

// Layout for the Login and Register pages: the terraces at this hour with the coin as their moon or sun, and the page's form
// (<Outlet />) beside them. It is Noir in both themes (data-tone), like the landing page it comes from.
export default function AuthLayout() {
  const { t } = useTranslation();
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
    <main id="main" className={styles.page} data-tone="noir">
      <section className={styles.view} data-light={waking.asleep ? 'night' : daylight()}>
        <WakingScene {...waking} />
        <Link to="/welcome" className={styles.coin} title={t('nav.toWelcome')}>
          <Logo size={132} showName={false} turning />
        </Link>
        <p className={styles.headline}>{t('auth.pitchHeadline')}</p>
      </section>

      <section className={styles.formSide}>
        <LanguageSwitcher className={styles.language} />
        <Suspense fallback={<LoadingState />}>
          <Outlet context={{ waking, setWaiting } satisfies AuthOutlet} />
        </Suspense>
      </section>
    </main>
  );
}
