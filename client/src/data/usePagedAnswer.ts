import { useState } from 'react';
import type { Page } from '../api/types.ts';
import { useAnswer, type AnswerOptions, type Question } from './useAnswer.ts';

// useAnswer for a list that comes in pages, one at a time. ask(page) gives the question (queries.ts).
//   const { data, loading, error, changing, page, setPage } = usePagedAnswer(transfersOn);
// The page before stays on screen until the next one is there. A page without rows gives way to the last one there is: its
// rows were deleted, here or on another device.
export function usePagedAnswer<Item, Meta extends { totalPages?: number }>(
  ask: (page: number) => Question<Page<Item, Meta>>,
  options?: Pick<AnswerOptions, 'enabled'>
) {
  const [page, setPage] = useState(1);
  const list = useAnswer(ask(page), { ...options, keepPrevious: true });
  const { data, changing } = list;
  const empty = data?.items.length === 0;
  const beyond = page > 1 && empty && !changing;
  if (beyond) setPage(Math.min(page - 1, Math.max(data.meta.totalPages ?? 1, 1)));

  // A list says "nothing here" only when that is the answer to its own question
  return { ...list, loading: list.loading || beyond || (changing && empty), page, setPage };
}
