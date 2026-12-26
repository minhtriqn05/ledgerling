import { useEffect, useState } from 'react';

// The ticked rows (bulk actions). ids: a Set of transaction ids; rows: the transactions on screen.
export function useSelection(rows) {
  const [ids, setIds] = useState(() => new Set());

  // A ticked row that is no longer on the page (another page, filter or search, or it was deleted) is unticked
  useEffect(() => {
    setIds((current) => {
      const onPage = new Set(rows.map((row) => row._id));
      const kept = [...current].filter((id) => onPage.has(id));
      return kept.length === current.size ? current : new Set(kept);
    });
  }, [rows]);

  function toggle(id) {
    setIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // The "select all" box ticks every row shown on this page, or clears them
  function toggleAll(checked) {
    setIds(new Set(checked ? rows.map((row) => row._id) : []));
  }

  function untick(id) {
    setIds((current) => new Set([...current].filter((other) => other !== id)));
  }

  return { ids, toggle, toggleAll, untick, clear: () => setIds(new Set()) };
}
