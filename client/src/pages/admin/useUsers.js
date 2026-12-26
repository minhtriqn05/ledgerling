import { useCallback, useState } from 'react';
import { adminUsers } from '../../data/queries.js';
import { useAnswer, useShown } from '../../data/useAnswer.js';
import { useSearchText } from '../../hooks/useSearchText.js';

// One page of the accounts of the site (GET /api/admin/users) whose name or email matches the search. The next page or search
// leaves the rows on screen until it is there (changing).
// searchInput is what stands in the search box, q the search of the rows on screen.
export function useUsers() {
  const [{ q, page }, setQuestion] = useState({ q: '', page: 1 });
  // A new search starts on page 1
  const search = useCallback((changes) => setQuestion({ page: 1, ...changes }), []);
  const [searchInput, setSearchInput] = useSearchText(q, search);
  const { data, error, reload, changing } = useAnswer(adminUsers({ q, page }), { keepPrevious: true });

  return {
    searchInput,
    setSearchInput,
    q: useShown(q, changing),
    setPage: (next) => setQuestion({ q, page: next }),
    data,
    changing,
    error,
    reload,
  };
}
