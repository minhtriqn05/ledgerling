import { useTranslation } from 'react-i18next';
import { useOnline } from '../../hooks/useOnline.ts';
import { useOutbox } from '../../outbox/outbox.ts';
import { countWaiting, needDecision } from '../../outbox/queue.ts';
import Button from '../Button/Button.tsx';
import Icon from '../Icon.tsx';
import styles from './OutboxNotice.module.css';

// On top of every signed-in page: there is no network, and what that means; and changes that need a decision. While the network is
// there but the server still sleeps, UpdatingPill says what waits.
export default function OutboxNotice({ onDecide }: { onDecide: () => void }) {
  const { t } = useTranslation();
  const online = useOnline();
  const entries = useOutbox();
  const waiting = countWaiting(entries);
  const problems = needDecision(entries).length;

  return (
    <>
      {!online && (
        <div className={styles.notice} role="status">
          <Icon name="alert" size={18} />
          <p className={styles.text}>
            <strong>{t('offline.banner')}</strong>
            <span>{waiting > 0 ? t('outbox.waitingOffline', { count: waiting }) : t('offline.note')}</span>
          </p>
        </div>
      )}
      {problems > 0 && (
        <div className={`${styles.notice} ${styles.problems}`} role="status">
          <Icon name="alert" size={18} />
          <p className={styles.text}>
            <strong>{t('outbox.needsYou', { count: problems })}</strong>
            <span>{t('outbox.needsYouText')}</span>
          </p>
          <Button size="sm" variant="secondary" onClick={onDecide}>
            {t('outbox.decide')}
          </Button>
        </div>
      )}
    </>
  );
}
