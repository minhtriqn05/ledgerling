import { useState } from 'react';

const NONE = new Set();

// The ticked rows (bulk actions). ids: a Set of transaction ids; rows: the transactions on screen; view: the filters that
// gave them, page and search included.
export function useSelection(rows, view) {
  const [ticked, setIds] = useState(NONE);
  const [seenView, setSeenView] = useState(view);

  // Only what is on the page counts. A row that is being deleted keeps its tick: when the API refuses, it comes back with it.
  const ids = new Set(rows.map((row) => row._id).filter((id) => ticked.has(id)));
  // Another page, filter or search: what it does not show is unticked for good
  if (view !== seenView) {
    setSeenView(view);
    setIds(ids);
  }

  function toggle(id) {
    setIds((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  // The "select all" box ticks every row shown on this page, or clears them. Not one that is being saved: a new one has no
  // id yet that the API knows.
  function toggleAll(checked) {
    setIds(new Set(checked ? rows.filter((row) => !row.saving).map((row) => row._id) : []));
  }

  return { ids, toggle, toggleAll, clear: () => setIds(NONE) };
}
