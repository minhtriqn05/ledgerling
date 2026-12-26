import { useRef, useState } from 'react';
import type { Transaction } from '../../api/types.ts';
import type { Shown } from '../../data/patch.ts';

const NONE = new Set<string>();
export type Selection = ReturnType<typeof useSelection>;

// The ticked rows (bulk actions). ids: a Set of transaction ids; rows: the transactions on screen; view: the filters that
// gave them, page and search included. active: the boxes show on a phone too, also before the first row is ticked.
export function useSelection(rows: Shown<Pick<Transaction, '_id'>>[], view: unknown) {
  const [ticked, setIds] = useState(NONE);
  const [seenView, setSeenView] = useState(view);
  const [started, setStarted] = useState(false);
  // The row that was ticked or unticked last. Nothing on screen shows it, so it draws nothing.
  const last = useRef<string | null>(null);

  // Only what is on the page counts. A row that is being deleted keeps its tick: when the API refuses, it comes back with it.
  const ids = new Set(rows.map((row) => row._id).filter((id) => ticked.has(id)));
  // Another page, filter or search: what it does not show is unticked for good
  if (view !== seenView) {
    setSeenView(view);
    setIds(ids);
  }

  // range: every row from the last one to this one gets what this one gets
  function toggle(id: string, range = false) {
    const from = rows.findIndex((row) => row._id === last.current);
    last.current = id;
    if (range && from >= 0) return toggleRange(from, rows.findIndex((row) => row._id === id));
    setIds((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  function toggleRange(from: number, to: number) {
    const between = rows.slice(Math.min(from, to), Math.max(from, to) + 1).filter((row) => !row.saving);
    setIds((current) => {
      const next = new Set(current);
      const tick = !current.has(rows[to]!._id);
      between.forEach(({ _id }) => (tick ? next.add(_id) : next.delete(_id)));
      return next;
    });
  }

  function clear() {
    setIds(NONE);
    setStarted(false);
    last.current = null;
  }

  // The "select all" box ticks every row shown on this page, or clears them. Not one that is being saved: a new one has no
  // id yet that the API knows.
  function toggleAll(checked: boolean) {
    setIds(new Set(checked ? rows.filter((row) => !row.saving).map((row) => row._id) : []));
  }

  return { ids, active: started || ids.size > 0, start: () => setStarted(true), toggle, toggleAll, clear };
}
