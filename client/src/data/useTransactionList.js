import { useMemo } from 'react';
import { useDeletedIds } from './deletions.js';
import { pageWithout } from './patch.js';
import { useAnswer } from './useAnswer.js';

// useAnswer for a list of transactions (transactionsWith and recentOf in queries.js), without the ones that were just
// deleted and wait for their Undo
export function useTransactionList(question, options) {
  const { data, ...answer } = useAnswer(question, options);
  const deleted = useDeletedIds();
  const list = useMemo(() => data && pageWithout(data, (id) => deleted.has(id)), [data, deleted]);
  return { ...answer, data: list };
}
