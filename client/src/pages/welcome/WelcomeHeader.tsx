import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext.tsx';
import LanguageSwitcher from '../../components/LanguageSwitcher/LanguageSwitcher.tsx';
import Logo from '../../components/Logo/Logo.tsx';
import styles from './WelcomeHeader.module.css';

// Whether the bar stands on something bright: whether a part of the page marked data-bright is in the upper twentieth of the
// window, where the bar is.
function useBright() {
  const [bright, setBright] = useState(false);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const under = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) under[isIntersecting ? 'add' : 'delete'](target);
        setBright(under.size > 0);
      },
      { rootMargin: '0px 0px -95% 0px' }
    );
    for (const part of document.querySelectorAll('[data-bright]')) observer.observe(part);
    return () => observer.disconnect();
  }, []);

  return bright;
}

// The bar at the top, which stays there while the page scrolls: the logo, the parts of the page, the language and Log in (or Open
// app). Over the night it is only words; once it is light it becomes a white pill.
export default function WelcomeHeader() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const bright = useBright();

  return (
    <header className={styles.header} data-tone={bright ? 'porcelain' : 'noir'} data-pill={bright || undefined}>
      <Link to="/welcome" className={styles.brand}>
        <Logo size={32} turning />
      </Link>
      <nav aria-label={t('welcome.sections')} className={styles.parts}>
        <a href="#one-day">{t('welcome.day')}</a>
        <a href="#chart">{t('welcome.chart')}</a>
        <a href="#try">{t('welcome.tryIt')}</a>
      </nav>
      <div className={styles.headerActions}>
        <LanguageSwitcher />
        <Link to={user ? '/' : '/login'} className={styles.headerLink}>
          {t(user ? 'welcome.openApp' : 'auth.logIn')}
        </Link>
      </div>
    </header>
  );
}
