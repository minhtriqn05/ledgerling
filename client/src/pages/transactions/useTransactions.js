import { changesToShow } from './transactionFilters.js';
import { useSearchText } from './useSearchText.js';
import { useTransactionData } from './useTransactionData.js';
import { useTransactionFilters } from './useTransactionFilters.js';

// The list of the Transactions page: its filters, its rows with everything around them, and what can change them.
// The parts of the page get this object as `list`.
export function useTransactions() {
  const { filters, apiFilters, change } = useTransactionFilters();
  const [searchText, setSearchText] = useSearchText(filters.q, change);
  const { startLoading, refresh, refreshCategories, ...data } = useTransactionData({ filters, apiFilters, change });

  function reload() {
    startLoading();
    refresh();
  }

  // "Try again": the message can be about the categories too
  function retry() {
    refreshCategories();
    reload();
  }

  // Writes the changes to the address (and so goes back to page 1, see withChanges); the list loads by itself then.
  // (Search and page changes keep the old rows on screen until the new ones arrive.) What is chosen already, like the tag
  // the list is filtered by, loads nothing, so no answer would come to end "Loading…".
  function changeFilters(changes) {
    if (change(changes)) startLoading();
  }

  function clearSearch() {
    setSearchText('');
    change({ q: '' });
  }

  function clearFilters() {
    setSearchText('');
    changeFilters({ q: '', category: '', wallet: '', tag: '', sort: '', from: '', to: '' });
  }

  // Follows a transaction that was just saved. When that leaves the address as it was, only the refresh loads the list again.
  function showSaved(transaction) {
    setSearchText('');
    startLoading();
    change(changesToShow(transaction, filters));
    refresh();
  }

  return {
    ...data,
    ready: !data.loading && !data.error,
    filters,
    apiFilters,
    search: { text: searchText, setText: setSearchText, clear: clearSearch },
    changeFilters,
    clearFilters,
    changePage: (page) => change({ page }),
    showSaved,
    reload,
    retry,
  };
}
