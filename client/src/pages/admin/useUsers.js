import { useEffect, useState } from 'react';
import { getAdminUsers } from '../../api/admin.js';
import { useLoad } from '../../hooks/useLoad.js';

// Wait this long after the last key before searching, so one request is sent per word and not per letter.
const SEARCH_DELAY_MS = 300;

// One page of the accounts of the site (GET /api/admin/users) whose name or email matches the search.
// searchInput is what stands in the search box, q the search that was sent.
export function useUsers() {
  const [searchInput, setSearchInput] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useLoad(() => getAdminUsers({ q, page }), [q, page]);

  // Copy the typed text into the search once the typing stopped; a new search starts on page 1.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(searchInput.trim());
      setPage(1);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  return { searchInput, setSearchInput, q, setPage, data, loading, error, reload };
}
