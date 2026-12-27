import { Trans, useTranslation } from 'react-i18next';
import { formatVnd } from '../../utils/format.ts';
import Rising from './Rising.tsx';
import RollingAmount from './RollingAmount.tsx';
import WaysIn from './WaysIn.tsx';
import { SPENT_TODAY } from './example.ts';
import scenes from './Scenes.module.css';
import styles from './Night.module.css';

// The first scene: a question over the valley at night. Scrolling on, the coin turns, and the eye goes through its hole into the
// morning. The words are there from the first moment; nothing waits for the canvas.
export default function Night({ onLeaving }: { onLeaving: (leaving: boolean) => void }) {
  const { t } = useTranslation();
  const amount = formatVnd(SPENT_TODAY);

  return (
    <section className={`${scenes.scene} ${styles.night}`} data-scene="night" aria-labelledby="welcome-title">
      <div className={`${scenes.pinned} ${styles.pinned}`}>
        <div className={styles.words}>
          <h1 id="welcome-title" className={styles.title}>
            <Rising>{t('welcome.night.title')}</Rising>
          </h1>
          <p className={styles.text}>
            <Trans i18nKey="welcome.night.text" values={{ amount }} components={{ amount: <RollingAmount /> }} />
          </p>
          <WaysIn onLeaving={onLeaving} />
        </div>
        {/* The next scene says the same with a heading */}
        <p className={styles.through} aria-hidden="true">
          {t('welcome.night.through')}
        </p>
      </div>
      {/* From here to the end of the scene the bar at the top stands on light (WelcomeHeader.tsx) */}
      <i className={styles.light} data-bright aria-hidden="true" />
    </section>
  );
}
