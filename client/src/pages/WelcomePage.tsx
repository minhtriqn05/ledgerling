import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getAppReady } from '../config/pages.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { pressAgain } from '../utils/earlyPress.ts';
import LoadingState from '../components/LoadingState/LoadingState.tsx';
import Backdrop from './welcome/Backdrop.tsx';
import Fields from './welcome/Fields.tsx';
import Mist from './welcome/Mist.tsx';
import Night from './welcome/Night.tsx';
import NightAgain from './welcome/NightAgain.tsx';
import OneDay from './welcome/OneDay.tsx';
import Ours from './welcome/Ours.tsx';
import Thought from './welcome/Thought.tsx';
import WelcomeFooter from './welcome/WelcomeFooter.tsx';
import WelcomeHeader from './welcome/WelcomeHeader.tsx';
import WriteLine from './welcome/WriteLine.tsx';
import { useFilm } from './welcome/useFilm.ts';
import styles from './WelcomePage.module.css';

// The public landing page (/welcome): one day of money, from a night of "where did it all go?" through the morning mist to a quiet
// night. The further somebody scrolls, the lighter it gets. A visitor who opens the site lands here (ProtectedRoute sends "/" to
// it); a signed-in user can open it too (the logo in the sidebar and the breadcrumb lead here) and sees "Open app" instead of
// Log in and the buttons to start.
// The night is Noir and the sheet in the middle Porcelain, in both themes (data-tone). Behind the scenes stands one canvas
// (film/). Until it plays (data-playing), and where it never does because somebody asked for less motion or the device is too slow
// (data-still), the scenes stand over pictures.
// All the text is in locales/*.json under "welcome".
export default function WelcomePage() {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const page = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false);
  const film = useFilm(page, !loading, leaving);
  useDocumentTitle(t('welcome.documentTitle'));
  useEffect(getAppReady, []);
  // A moment later, when everything around the page is there too
  useEffect(() => {
    const timer = setTimeout(pressAgain);
    return () => clearTimeout(timer);
  }, []);

  // A stored token is still being checked: do not show the wrong buttons for a moment
  if (loading) return <LoadingState fullScreen />;

  return (
    <div ref={page} className={styles.page} data-tone="noir" data-still={film === 'still' || undefined} data-playing={film === 'playing' || undefined}>
      <Backdrop />
      <WelcomeHeader />
      <main id="main" className={styles.scenes}>
        <Night onLeaving={setLeaving} />
        <Mist />
        <div className={styles.paper} data-tone="porcelain" data-scene="paper" data-bright>
          <Thought />
          <OneDay />
          <Fields />
          <WriteLine />
          <Ours />
        </div>
        <NightAgain signedIn={Boolean(user)} />
      </main>
      <WelcomeFooter />
    </div>
  );
}
