import { useEffect, useState } from 'react';
import type { MetaOf, Transaction } from '../../api/types.ts';
import type { Shown } from '../../data/patch.ts';
import { allCategories, allWallets } from '../../data/queries.ts';
import { useChoices, useShown } from '../../data/useAnswer.ts';
import { useTransactionList } from '../../data/useTransactionList.ts';
import { changesToShow, questionOf, type Place } from './transactionFilters.ts';
import { useTransactionFilters } from './useTransactionFilters.ts';

const NOTHING: { items: Shown<Transaction>[]; meta: Partial<MetaOf<'GET /transactions'>> } = { items: [], meta: {} };
export type TransactionsList = ReturnType<typeof useTransactions>;

// The list of the Transactions page: its filters, its rows with everything around them, and what can change them.
// The parts of the page get this object as `list`.
// - rows: the transactions on screen. meta: { page, limit, total, totalPages, totals }, where totals are those of the whole
//   month; there are none with a date range.
// - The next answer (another filter, month or page) leaves the rows on screen until it is there. changing is true meanwhile,
//   and shown holds the filters of those rows.
// - categories and wallets: what useChoices gives for them.
export function useTransactions() {
  const { filters, change, follow } = useTransactionFilters();
  const { page } = filters;
  const { data, loading, error, reload, changing } = useTransactionList(questionOf(filters), { keepPrevious: true });
  const shown = useShown(filters, changing);
  const categories = useChoices(allCategories);
  const wallets = useChoices(allWallets);
  const { items: rows, meta } = data ?? NOTHING;
  const empty = rows.length === 0;

  // There is no such page (any more): its last row was deleted, or the link was edited. The last one there is opens.
  const { totalPages } = meta;
  const beyond = data !== null && empty && !changing && page > 1;
  useEffect(() => {
    // A page of an answer always says how many there are
    if (beyond) change({ page: Math.min(page - 1, Math.max(totalPages!, 1)) }, { replace: true });
  }, [beyond, page, totalPages, change]);

  // "Clear filters" also drops what was typed a moment ago and is not in the address yet: a new number makes a new box
  const [searchBox, setSearchBox] = useState(0);
  function clearFilters() {
    setSearchBox((number) => number + 1);
    change({ q: '', category: '', wallet: '', tag: '', sort: '', from: '', to: '' });
  }

  return {
    filters,
    shown,
    changing,
    rows,
    meta,
    // An empty list says "No transactions" only when that is the answer to these filters
    loading: loading || beyond || (changing && empty),
    error,
    reload,
    categories,
    wallets,
    searchBox,
    change,
    clearFilters,
    // Goes to where a transaction that was just added or changed can be seen, and returns what goes back
    follow: (transaction: Place) => follow(changesToShow(transaction, filters)),
  };
}
