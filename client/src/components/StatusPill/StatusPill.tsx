import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveStatus } from '../../context/SocketContext.tsx';
import { useOnline } from '../../hooks/useOnline.ts';
import { useOutbox } from '../../outbox/outbox.ts';
import { countWaiting, needDecision } from '../../outbox/queue.ts';
import { didAnswer, subscribeToRequests } from '../../utils/requestTracker.ts';
import Button from '../Button/Button.tsx';
import Icon, { type IconName } from '../Icon.tsx';
import UpdateInvite from './UpdateInvite.tsx';
import { useOldNumbers } from './useOldNumbers.ts';
import styles from './StatusPill.module.css';

type State = 'offline' | 'decide' | 'waiting' | 'updating' | 'unreachable' | 'reconnecting';
const ICONS: Record<State, IconName> = {
  offline: 'wifiOff',
  decide: 'alert',
  waiting: 'clock',
  updating: 'cloud',
  unreachable: 'wifiOff',
  reconnecting: 'cloud',
};

// The one place that says how things stand between this device and the server, and only while there is something to say: no network,
// changes that wait or need a decision, numbers of the last visit while the server wakes up. It lies over the page, so nothing moves
// when it comes and goes. data-status: whether the changes of other devices arrive.
export default function StatusPill({ onDecide }: { onDecide: () => void }) {
  const { t } = useTranslation();
  const online = useOnline();
  const live = useLiveStatus();
  const answered = useSyncExternalStore(subscribeToRequests, didAnswer);
  const entries = useOutbox();
  const waiting = countWaiting(entries);
  const problems = needDecision(entries).length;
  const oldSince = useOldNumbers();

  // The first that is true is the one that matters most
  const states: [State, boolean, string][] = [
    ['offline', !online, waiting > 0 ? t('outbox.waitingOffline', { count: waiting }) : t('offline.banner')],
    ['decide', problems > 0, t('outbox.needsYou', { count: problems })],
    ['waiting', waiting > 0, t('outbox.waitingOnline', { count: waiting })],
    ['updating', oldSince !== null, t('apiStatus.updating', { time: oldSince })],
    ['unreachable', answered === false, t('apiStatus.unreachable')],
    ['reconnecting', live === 'reconnecting', t('live.reconnecting')],
  ];
  const [state, , words] = states.find(([, isTrue]) => isTrue) ?? [];

  return (
    <div className={styles.place} role="status" data-testid="live-status" data-status={online ? live : 'reconnecting'}>
      {state && (
        <span className={styles.pill} data-state={state}>
          <Icon name={ICONS[state]} size={18} />
          {words}
          {state === 'decide' && (
            <Button size="sm" onClick={onDecide}>
              {t('outbox.decide')}
            </Button>
          )}
        </span>
      )}
      <UpdateInvite />
    </div>
  );
}
