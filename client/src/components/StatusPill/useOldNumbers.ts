import { useEffect, useState } from 'react';
import { useIsFetching, type QueryFilters } from '@tanstack/react-query';
import { queryClient } from '../../data/queryClient.ts';
import { formatMoment } from '../../utils/format.ts';

const OPENED_AT = Date.now();
const OF_LAST_TIME: QueryFilters = {
  type: 'active',
  predicate: ({ state }) => state.data !== undefined && state.dataUpdatedAt < OPENED_AT,
};
// An answer that comes sooner is not worth a word
const PATIENCE_MS = 400;

const oldest = () => Math.min(...queryClient.getQueryCache().findAll(OF_LAST_TIME).map(({ state }) => state.dataUpdatedAt));

// The app opens with the numbers of the last visit (data/storage.ts). While the new ones are on their way, which takes a server that
// was asleep up to a minute, this is the moment the old ones are from: "20:15". Otherwise null.
export function useOldNumbers() {
  const asking = useIsFetching(OF_LAST_TIME, queryClient) > 0;
  const [since, setSince] = useState<string | null>(null);

  useEffect(() => {
    if (!asking) return undefined;
    const timer = setTimeout(() => {
      const at = oldest();
      if (Number.isFinite(at)) setSince(formatMoment(at));
    }, PATIENCE_MS);
    return () => {
      clearTimeout(timer);
      setSince(null);
    };
  }, [asking]);

  return since;
}
