import { useTranslation } from 'react-i18next';
import { useLiveStatus } from '../../context/SocketContext.tsx';
import { useOnline } from '../../hooks/useOnline.ts';
import StatusDot from '../StatusDot/StatusDot.tsx';
import styles from './LiveStatus.module.css';

// The small dot in the navigation: is this device receiving the changes of the other devices right now?
// Without a network the answer is no at once; a socket itself can take a while to notice that its connection is gone.
// For the moment in which the app connects, every time it opens, the dot is alone: there is nothing to tell yet.
export default function LiveStatus({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const socketStatus = useLiveStatus();
  const online = useOnline();
  const status = online ? socketStatus : 'reconnecting';
  const live = status === 'live';
  const connecting = status === 'connecting';

  return (
    <span
      className={`${styles.status} ${className}`}
      role="status"
      title={connecting ? undefined : t(`live.${status}Hint`)}
      data-testid="live-status"
      data-status={status}
    >
      <StatusDot tone={live ? 'income' : undefined} glow={live} />
      {!connecting && <span className={styles.words}>{t(`live.${status}`)}</span>}
    </span>
  );
}
