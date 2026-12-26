import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext.tsx';
import { getErrorMessage } from '../../api/client.ts';
import Alert from '../../components/Alert/Alert.tsx';
import Aurora from '../../components/Aurora/Aurora.tsx';
import Icon from '../../components/Icon.tsx';
import Reveal from '../../components/Motion/Reveal.tsx';
import ProductFrame from './ProductFrame.tsx';
import { shotOf } from './shots.ts';
import shared from './Welcome.module.css';
import styles from './Hero.module.css';

// The top of the page: the headline and the ways in. "Try the demo" signs in to the shared demo account with one click.
export default function Hero() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, loginAsDemo } = useAuth();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  async function handleDemo() {
    setError('');
    setStarting(true);
    try {
      if (await loginAsDemo()) navigate('/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setStarting(false);
    }
  }

  return (
    <section className={styles.hero} aria-labelledby="welcome-title">
      <Aurora drifting className={styles.heroAurora} />
      <Reveal className={styles.heroInner}>
        <p className={`eyebrow ${styles.eyebrow}`}>{t('welcome.eyebrow')}</p>
        <h1 id="welcome-title" className={styles.title}>
          {t('auth.pitchHeadline')}
        </h1>
        <p className={styles.lead}>{t('welcome.lead')}</p>

        {user ? (
          <div className={styles.actions}>
            <Link to="/" className={`${shared.cta} ${shared.primary}`}>
              {t('welcome.openApp')}
              <Icon name="arrowRight" size={18} />
            </Link>
          </div>
        ) : (
          <>
            <div className={styles.actions}>
              <Link to="/register" className={`${shared.cta} ${shared.primary}`}>
                {t('welcome.getStarted')}
                <Icon name="arrowRight" size={18} />
              </Link>
              <button type="button" className={`${shared.cta} ${shared.secondary}`} onClick={handleDemo} disabled={starting}>
                <Icon name="sprout" size={18} />
                {t('auth.tryDemo')}
              </button>
            </div>

            {/* Always in the page, so a screen reader announces the text when it appears */}
            <p className={styles.demoStatus} role="status">
              {starting ? t('welcome.demoStarting') : ''}
            </p>
            {error && <Alert>{error}</Alert>}
            {!starting && !error && <p className={styles.hint}>{t('welcome.demoHint')}</p>}
          </>
        )}
      </Reveal>

      {shotOf('dashboard') && <ProductFrame />}
    </section>
  );
}
