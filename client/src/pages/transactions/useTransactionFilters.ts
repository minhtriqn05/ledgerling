import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useSearchParams, type NavigateOptions } from 'react-router-dom';
import { readFilters, withChanges, type Changes } from './transactionFilters.ts';

// The filters in the address, and the way to change them.
// - filters: see readFilters. They are the same object until the address changes.
// - change(changes, options): writes changes into the address, see withChanges. options are those of navigate().
// - follow(changes): the same for a transaction that is shown before it is saved. Returns what brings the filters back when it
//   is refused. Neither does anything once the person is somewhere else.
export function useTransactionFilters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => readFilters(searchParams), [searchParams]);
  const change = useCallback(
    (changes: Changes, options?: NavigateOptions) => {
      const next = withChanges(searchParams, changes);
      if (next.toString() !== searchParams.toString()) setSearchParams(next, options);
    },
    [searchParams, setSearchParams]
  );

  const onScreen = useRef<string | null>(null); // the filters in the address now, null once the page was left
  useEffect(() => {
    onScreen.current = searchParams.toString();
    return () => {
      onScreen.current = null;
    };
  }, [searchParams]);

  function follow(changes: Changes) {
    const followed = withChanges(searchParams, changes).toString();
    if (onScreen.current === null || onScreen.current === followed) return () => {};
    change(changes);
    return () => {
      if (onScreen.current === followed) setSearchParams(searchParams, { replace: true });
    };
  }

  return { filters, change, follow };
}
