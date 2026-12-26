import { useTranslation } from 'react-i18next';
import type { Waking } from '../../hooks/useWaking.ts';
import styles from './WakingText.module.css';

// Says that the server is waking up, how long that usually takes and, as a line that fills, how far it is. It is always in
// the page, so a screen reader hears the text when it comes.
export default function WakingText({ asleep, expected, progress }: Waking) {
  const { t } = useTranslation();
  return (
    <div className={styles.waking}>
      <p role="status">{asleep ? t('waking.text', { seconds: expected }) : ''}</p>
      {asleep && (
        <span className={styles.line} aria-hidden="true">
          <span style={{ transform: `scaleX(${progress})` }} />
        </span>
      )}
    </div>
  );
}
