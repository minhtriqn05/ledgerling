import { useEffect, useState } from 'react';
import { useIsFetching, type QueryFilters } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { queryClient } from '../../data/queryClient.ts';
import StatusDot from '../StatusDot/StatusDot.tsx';
import styles from './UpdatingPill.module.css';

const OPENED_AT = Date.now();
const OF_LAST_TIME: QueryFilters = {
  type: 'active',
  predicate: ({ state }) => state.data !== undefined && state.dataUpdatedAt < OPENED_AT,
};
// An answer that comes sooner is not worth a word
const PATIENCE_MS = 400;

// The app opens with the numbers of the last visit (data/storage.ts). This line over the page says so while the new ones
// are on their way: a server that was asleep needs up to a minute.
export default function UpdatingPill() {
  const { t } = useTranslation();
  const asking = useIsFetching(OF_LAST_TIME, queryClient) > 0;
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!asking) return undefined;
    const timer = setTimeout(() => setSlow(true), PATIENCE_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [asking]);

  return (
    <div className={styles.place} role="status">
      {asking && slow && (
        <span className={styles.pill}>
          <StatusDot />
          {t('apiStatus.updating')}
        </span>
      )}
    </div>
  );
}
