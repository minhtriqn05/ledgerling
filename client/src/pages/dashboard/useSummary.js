import { useEffect, useState } from 'react';
import { getErrorMessage } from '../../api/axios.js';
import { getSummary } from '../../api/stats.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { currentMonth } from '../../utils/vnDate.js';

// The month of the Dashboard and its numbers: the hero, the monthly chart and the categories come from this one request.
// It does not use useLoad, which still shows the old numbers for a moment after a change: every card below would load its
// data for the new month twice.
export function useSummary() {
  const [month, setMonth] = useState(currentMonth);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // A new number runs the effect below again
  const [reloadKey, setReloadKey] = useState(0);
  const loadAgain = () => setReloadKey((key) => key + 1);

  useEffect(() => {
    let cancelled = false; // StrictMode runs effects twice in dev; ignore an outdated answer
    getSummary(month)
      .then((data) => {
        if (cancelled) return;
        setSummary(data);
        setError('');
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [month, reloadKey]);

  // Another device changed something: the numbers change in place, without a loading state
  useLiveRefresh(['transactions', 'categories', 'budgets', 'goals', 'debts', 'wallets', 'recurring'], loadAgain);

  // Shows "Loading…" again and clears an old error
  function startLoading() {
    setLoading(true);
    setError('');
  }

  function changeMonth(nextMonth) {
    startLoading();
    setMonth(nextMonth);
  }

  function retry() {
    startLoading();
    loadAgain();
  }

  return { month, changeMonth, summary, loading, error, retry };
}
