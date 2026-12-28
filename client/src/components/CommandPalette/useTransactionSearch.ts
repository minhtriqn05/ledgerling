import { useEffect, useState } from 'react';
import { getTransactions } from '../../api/transactions.ts';
import type { Transaction } from '../../api/types.ts';

// Wait this long after the last key before asking the API, so one request is sent per word and not per letter
const SEARCH_DELAY_MS = 250;
const MIN_SEARCH_LENGTH = 2;
const MAX_RESULTS = 8;
// "All time" for the search: the API looks at the current month without a date
const SEARCH_FROM = '2000-01-01';

// The transactions that hold the text, in their note, category, tags, wallet or amount: { items, loading, failed }
export function useTransactionSearch(query: string) {
  const wanted = query.trim();
  const [state, setState] = useState<{ wanted: string; items: Transaction[]; failed: boolean }>({ wanted: '', items: [], failed: false });
  const enabled = wanted.length >= MIN_SEARCH_LENGTH;

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    const timer = setTimeout(() => {
      getTransactions({ q: wanted, from: SEARCH_FROM, limit: MAX_RESULTS })
        .then(({ items }) => {
          if (!cancelled) setState({ wanted, items, failed: false });
        })
        .catch(() => {
          if (!cancelled) setState({ wanted, items: [], failed: true });
        });
    }, SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [wanted, enabled]);

  if (!enabled) return { items: [], loading: false, failed: false };
  // An answer for an older text is not shown
  if (state.wanted !== wanted) return { items: [], loading: true, failed: false };
  return { items: state.items, loading: false, failed: state.failed };
}
