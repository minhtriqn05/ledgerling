import { useTranslation } from 'react-i18next';
import Reveal from '../../components/Motion/Reveal.jsx';
import { SHOT_SIZE, shotOf } from './shots.js';
import shared from './Welcome.module.css';
import styles from './Screenshots.module.css';

const SHOT_KEYS = ['dashboard', 'transactions', 'budgets', 'goals'];

// "See it in action": the pictures of four pages, each with a line below it
export default function Screenshots() {
  const { t } = useTranslation();
  const shots = SHOT_KEYS.filter(shotOf);
  if (shots.length === 0) return null;

  return (
    <section className={shared.section} aria-labelledby="welcome-shots">
      <h2 id="welcome-shots" className={shared.sectionTitle}>
        {t('welcome.shotsTitle')}
      </h2>
      <ul className={styles.shots}>
        {shots.map((key, index) => (
          <Reveal as="li" onScroll index={index} key={key}>
            <figure className={styles.shot}>
              <img
                src={shotOf(key)}
                alt={t(`welcome.shots.${key}.alt`)}
                width={SHOT_SIZE.width}
                height={SHOT_SIZE.height}
                loading="lazy"
                decoding="async"
              />
              <figcaption>{t(`welcome.shots.${key}.caption`)}</figcaption>
            </figure>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
