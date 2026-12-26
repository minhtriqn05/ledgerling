import { useEffect, useMemo, useReducer, useState } from 'react';
import { getErrorMessage } from '../../api/axios.js';
import { getCategories } from '../../api/categories.js';
import { getSummary } from '../../api/stats.js';
import { getTransactions } from '../../api/transactions.js';
import { getWallets } from '../../api/wallets.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { useLoad } from '../../hooks/useLoad.js';
import { useDeleteWithUndo } from './useDeleteWithUndo.js';

const LOADING = { loading: true, error: '' };
const LOADED = { loading: false, error: '' };
const failed = (err) => ({ loading: false, error: getErrorMessage(err) });

// A number and the function that raises it: an effect that has the number in its list runs again then
const useRefreshKey = () => useReducer((key) => key + 1, 0);

// Hands over the answer of a request, unless the effect that sent it was cleaned up by then: the filters changed again,
// or StrictMode ran the effect twice in dev. Returns that clean-up.
function ask(request, onAnswer, onError) {
  let cancelled = false;
  request
    .then((answer) => {
      if (!cancelled) onAnswer(answer);
    })
    .catch((err) => {
      if (!cancelled) onError(err);
    });
  return () => {
    cancelled = true;
  };
}

// The totals show the whole month, so they come from the summary and not from the (one page) list. null while they are on
// their way: the summary of another month must not be shown under the name of this one.
// If the request fails (failed: true) the totals are simply hidden; the list has its own error state.
function useMonthSummary(month, refreshKey) {
  const [summary, setSummary] = useState(null);

  useEffect(() => ask(getSummary(month), setSummary, () => setSummary({ month, failed: true })), [month, refreshKey]);

  return summary?.month === month ? summary : null;
}

// Everything the Transactions page loads. filters, apiFilters and change come from useTransactionFilters.
// - loading and error are those of the list. rows: the transactions on screen, meta: { page, limit, total, totalPages }.
// - refresh() asks for the list and the totals again; the old rows stay on screen until the new ones arrive.
// - startLoading() shows "Loading…" (and clears an old error) until the next answer.
// - remove(id) deletes a transaction, with Undo.
export function useTransactionData({ filters, apiFilters, change }) {
  const { month, page } = filters;
  const [status, setStatus] = useState(LOADING);
  const [categories, setCategories] = useState([]);
  const [list, setList] = useState({ items: [], meta: null }); // the loaded page, as the API answered it
  const [categoriesKey, refreshCategories] = useRefreshKey();
  const [listKey, refresh] = useRefreshKey();

  // The categories fill the filter and the form. They load once.
  useEffect(() => ask(getCategories(), setCategories, (err) => setStatus(failed(err))), [categoriesKey]);

  // So do the wallets. Without them the page still works: a new transaction goes to the default wallet.
  const wallets = useLoad(getWallets, []);

  // The list loads whenever a filter or the page changes. `change` is new after every change of the address, so also after
  // one that leaves the filters as they were (this month, written out): "Loading…" ends then too.
  useEffect(
    () =>
      ask(
        getTransactions({ ...apiFilters, page }),
        (answer) => {
          // The page we asked for does not exist (its last row was deleted, or the link was edited): go to the last one.
          if (answer.items.length === 0 && page > 1) {
            change({ page: Math.max(answer.meta.totalPages, 1) }, { replace: true });
            return;
          }
          setList(answer);
          setStatus(LOADED);
        },
        (err) => setStatus(failed(err))
      ),
    [apiFilters, page, listKey, change]
  );
  const summary = useMonthSummary(month, listKey);

  // Another device changed something: the rows and totals change in place, an open dialog stays open
  useLiveRefresh('transactions', refresh);
  useLiveRefresh('categories', () => {
    refreshCategories();
    refresh();
  });
  useLiveRefresh('wallets', () => {
    wallets.refresh();
    refresh();
  });

  const { hiddenIds, remove } = useDeleteWithUndo((id) => {
    // Take it out of the list now; the refresh brings the page count, the totals and the rows that move up
    setList(({ items, meta }) => ({ items: items.filter((item) => item._id !== id), meta }));
    refresh();
  });
  // Rows waiting for their Undo time are already gone from the screen (and from the counts)
  const rows = useMemo(() => list.items.filter((item) => !hiddenIds.has(item._id)), [list.items, hiddenIds]);
  const total = Math.max((list.meta?.total ?? 0) - (list.items.length - rows.length), 0);

  return {
    ...status,
    rows,
    meta: { ...list.meta, total },
    summary,
    categories,
    wallets: wallets.data ?? [],
    startLoading: () => setStatus(LOADING),
    refresh,
    refreshCategories,
    remove,
  };
}
