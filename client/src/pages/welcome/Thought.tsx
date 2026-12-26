import { useTranslation } from 'react-i18next';
import styles from './Thought.module.css';

// One paragraph, large, that gets its ink word by word while it scrolls through the window. The movement belongs to the scroll
// (animation-timeline in the CSS), so it needs no script; a browser without it shows the paragraph in full ink.
export default function Thought() {
  const { t } = useTranslation();
  const words = t('welcome.thought').split(' ');

  return (
    <section className={styles.thought}>
      <p className={styles.words}>
        {words.map((word, index) => (
          <span key={index} style={{ '--at': index / words.length }}>
            {word}{' '}
          </span>
        ))}
      </p>
    </section>
  );
}
