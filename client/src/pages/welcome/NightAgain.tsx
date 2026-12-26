import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import buttons from './Buttons.module.css';
import ValleyPicture from './ValleyPicture.tsx';
import scenes from './Scenes.module.css';
import styles from './NightAgain.module.css';

// The last scene: dusk turns to night, the four L come together to the coin again, and an account is one click away
export default function NightAgain({ signedIn }: { signedIn: boolean }) {
  const { t } = useTranslation();

  return (
    <section className={`${scenes.scene} ${styles.night}`} data-scene="closing" aria-labelledby="welcome-closing">
      <div className={`${scenes.pinned} ${styles.pinned}`}>
        <div className={scenes.stillPicture}>
          <ValleyPicture hour="night" coin="above" />
        </div>
        <div className={styles.words}>
          <h2 id="welcome-closing" className={scenes.headline}>
            {t('welcome.closing.title')}
          </h2>
          {signedIn ? (
            <Link to="/" className={`${buttons.button} ${buttons.pearl} ${buttons.large}`}>
              {t('welcome.openApp')}
            </Link>
          ) : (
            <>
              <Link to="/register" className={`${buttons.button} ${buttons.pearl} ${buttons.large}`}>
                {t('welcome.closing.button')}
              </Link>
              <p>{t('welcome.closing.text')}</p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
