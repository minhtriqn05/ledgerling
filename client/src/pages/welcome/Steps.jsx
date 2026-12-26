import { useTranslation } from 'react-i18next';
import Reveal from '../../components/Motion/Reveal.jsx';
import shared from './Welcome.module.css';
import styles from './Steps.module.css';

const STEPS = ['signUp', 'addMoney', 'seePicture'];

// "How it works", in three steps
export default function Steps() {
  const { t } = useTranslation();

  return (
    <section className={shared.section} aria-labelledby="welcome-how">
      <h2 id="welcome-how" className={shared.sectionTitle}>
        {t('welcome.howTitle')}
      </h2>
      <ol className={styles.steps}>
        {STEPS.map((key, index) => (
          <Reveal as="li" onScroll index={index} key={key} className={styles.step}>
            <span className={styles.stepNumber} aria-hidden="true">
              {index + 1}
            </span>
            <h3>{t(`welcome.steps.${key}.title`)}</h3>
            <p>{t(`welcome.steps.${key}.text`)}</p>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}
