import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext.tsx';
import { getErrorMessage } from '../../api/client.ts';
import Alert from '../../components/Alert/Alert.tsx';
import buttons from './Buttons.module.css';
import styles from './WaysIn.module.css';

// "Try the demo" signs in to the shared demo account with one click; "See one day" goes down to the story.
// Somebody who is signed in gets the way back into the app. onLeaving: whether the app is about to open.
export default function WaysIn({ onLeaving }: { onLeaving: (leaving: boolean) => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, loginAsDemo } = useAuth();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  async function handleDemo() {
    setError('');
    setStarting(true);
    onLeaving(true);
    try {
      if (await loginAsDemo()) navigate('/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setStarting(false);
      onLeaving(false);
    }
  }

  return (
    <>
      <div className={styles.ways}>
        {user ? (
          <Link to="/" className={`${buttons.button} ${buttons.pearl}`}>
            {t('welcome.openApp')}
          </Link>
        ) : (
          <button type="button" className={`${buttons.button} ${buttons.pearl}`} onClick={handleDemo} disabled={starting} data-early="demo">
            {t('auth.tryDemo')}
          </button>
        )}
        <a href="#one-day" className={`${buttons.button} ${buttons.glass}`}>
          {t('welcome.night.seeDay')}
        </a>
      </div>
      {!user && (
        <>
          {/* Always in the page, so a screen reader announces the text when it appears */}
          <p className={styles.status} role="status">
            {starting ? t('welcome.demoStarting') : ''}
          </p>
          {error && <Alert>{error}</Alert>}
          {!starting && !error && <p className={styles.hint}>{t('welcome.demoHint')}</p>}
        </>
      )}
    </>
  );
}
