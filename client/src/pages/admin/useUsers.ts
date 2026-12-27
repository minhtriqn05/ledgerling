import { useCallback, useState } from 'react';
import { adminUsers } from '../../data/queries.ts';
import { useAnswer, useShown } from '../../data/useAnswer.ts';
import { useSearchText } from '../../hooks/useSearchText.ts';

// One page of the accounts of the site (GET /api/admin/users) whose name or email matches the search. The next page or search
// leaves the rows on screen until it is there (changing).
// searchInput is what stands in the search box, q the search of the rows on screen.
export function useUsers() {
  const [{ q, page }, setQuestion] = useState({ q: '', page: 1 });
  // A new search starts on page 1
  const search = useCallback((changes: { q: string }) => setQuestion({ page: 1, ...changes }), []);
  const [searchInput, setSearchInput] = useSearchText(q, search);
  const { data, error, reload, changing } = useAnswer(adminUsers({ q, page }), { keepPrevious: true });

  return {
    searchInput,
    setSearchInput,
    q: useShown(q, changing),
    setPage: (next: number) => setQuestion({ q, page: next }),
    data,
    changing,
    error,
    reload,
  };
}
