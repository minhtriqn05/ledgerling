import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { readFilters, toApiFilters, withChanges } from './transactionFilters.js';

// The filters in the address, and the way to change them.
// - filters: see readFilters. apiFilters: the same as the API wants them, shared by the list and the CSV export; useMemo keeps
//   the same object until a filter changes.
// - change(changes, options): writes changes into the address, see withChanges. options are those of navigate().
//   Gives false when the address says the same already, so nothing will load. It is a new function after every change of
//   the address.
export function useTransactionFilters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readFilters(searchParams);
  const { month, categoryId, walletId, tag, q, sort, from, to } = filters;

  const apiFilters = useMemo(
    () => toApiFilters({ month, categoryId, walletId, tag, q, sort, from, to }),
    [month, categoryId, walletId, tag, q, sort, from, to]
  );
  const change = useCallback(
    (changes, options) => {
      const next = withChanges(searchParams, changes);
      if (next.toString() === searchParams.toString()) return false;
      setSearchParams(next, options);
      return true;
    },
    [searchParams, setSearchParams]
  );

  return { filters, apiFilters, change };
}
