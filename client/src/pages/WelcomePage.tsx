import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { getAppReady } from '../config/pages.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { useSpotlight } from '../hooks/useSpotlight.ts';
import LoadingState from '../components/LoadingState/LoadingState.tsx';
import Closing from './welcome/Closing.tsx';
import Features from './welcome/Features.tsx';
import Hero from './welcome/Hero.tsx';
import Screenshots from './welcome/Screenshots.tsx';
import Steps from './welcome/Steps.tsx';
import TrustList from './welcome/TrustList.tsx';
import WelcomeFooter from './welcome/WelcomeFooter.tsx';
import WelcomeHeader from './welcome/WelcomeHeader.tsx';
import styles from './WelcomePage.module.css';

// The public landing page (/welcome). A visitor who opens the site lands here (ProtectedRoute sends "/" to it);
// a signed-in user can open it too (the logo in the sidebar and the breadcrumb lead here) and sees "Open app" instead of
// Log in and Get started.
// The whole page is Noir in both themes (data-tone): it is the first thing anybody sees of Ledgerling.
// All the text is in locales/*.json under "welcome".
export default function WelcomePage() {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  useDocumentTitle(t('welcome.documentTitle'));
  useSpotlight();
  useEffect(getAppReady, []);

  // A stored token is still being checked: do not show the wrong buttons for a moment
  if (loading) return <LoadingState fullScreen />;

  return (
    <div className={styles.page} data-tone="noir">
      <WelcomeHeader />
      <main id="main">
        <Hero />
        <TrustList />
        <Features />
        <Screenshots />
        <Steps />
        {!user && <Closing />}
      </main>
      <WelcomeFooter />
    </div>
  );
}
