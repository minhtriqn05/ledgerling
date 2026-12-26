import { useEffect, useState, useSyncExternalStore } from 'react';
import { useIsFetching, type Query, type QueryFilters } from '@tanstack/react-query';
import { queryClient } from '../data/queryClient.ts';
import { getActiveRequests, subscribeToRequests } from '../utils/requestTracker.ts';

// Anything shorter does not show the bar at all, so a quick answer never makes it flicker
export const SHOW_AFTER_MS = 120;
// When everything is done the bar stays this long: a page whose code has just arrived asks for its data right after, and
// that keeps the bar on screen instead of making it go away and come back
export const HIDE_AFTER_MS = 150;

// A place on screen that is still empty. Numbers that are there already are renewed without a sign.
const FIRST_ANSWERS: QueryFilters = { type: 'active', predicate: (query: Query) => query.state.data === undefined };

// True while the thin bar at the top of the page should show: somebody waits for the first answer of the API, for a change
// to be saved, or for the code of a page (utils/requestTracker.ts).
export function useTopProgress() {
  const empty = useIsFetching(FIRST_ANSWERS, queryClient);
  const active = useSyncExternalStore(subscribeToRequests, getActiveRequests, () => 0);
  const [visible, setVisible] = useState(false);
  const busy = empty + active > 0;

  useEffect(() => {
    const timer = busy ? setTimeout(() => setVisible(true), SHOW_AFTER_MS) : setTimeout(() => setVisible(false), HIDE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [busy]);

  return visible;
}
