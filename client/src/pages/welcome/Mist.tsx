import { useTranslation } from 'react-i18next';
import CardStack from './CardStack.tsx';
import ValleyPicture from './ValleyPicture.tsx';
import scenes from './Scenes.module.css';
import styles from './Mist.module.css';

// The second scene: white mist over the valley at dawn, which goes where the pointer wipes it, with the scroll, or by itself.
// Then the day is there, and three things the app would say about it.
export default function Mist() {
  const { t } = useTranslation();

  return (
    <section className={`${scenes.scene} ${styles.mist}`} data-scene="mist" data-bright aria-labelledby="welcome-mist">
      <div className={`${scenes.pinned} ${styles.pinned}`}>
        <div className={scenes.stillPicture}>
          <ValleyPicture hour="dawn" />
        </div>
        <h2 id="welcome-mist" className={scenes.headline}>
          {t('welcome.mist.title')}
        </h2>
        <p className={styles.text}>{t('welcome.mist.text')}</p>
        <CardStack />
      </div>
    </section>
  );
}
