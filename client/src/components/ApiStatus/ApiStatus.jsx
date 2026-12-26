import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { didAnswer, subscribeToRequests } from '../../utils/requestTracker.js';
import StatusDot from '../StatusDot/StatusDot.jsx';
import styles from './ApiStatus.module.css';

// One line that says whether the browser can reach the API: did it answer the last request?
const STATUS = new Map([
  [null, { name: 'checking' }],
  [true, { name: 'connected', tone: 'income' }],
  [false, { name: 'unreachable', tone: 'expense' }],
]);

export default function ApiStatus() {
  const { t } = useTranslation();
  const { name, tone } = STATUS.get(useSyncExternalStore(subscribeToRequests, didAnswer));

  return (
    <p className={styles.status} role="status">
      <StatusDot tone={tone} />
      {t(`apiStatus.${name}`)}
    </p>
  );
}
