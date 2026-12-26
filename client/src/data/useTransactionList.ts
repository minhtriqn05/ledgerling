import { useMemo } from 'react';
import { useDeletedIds } from './deletions.ts';
import { pageWithout, type Rows } from './patch.ts';
import { useAnswer, type AnswerOptions, type Question } from './useAnswer.ts';

// useAnswer for a list of transactions (transactionsWith and recentOf in queries.ts), without the ones that were just
// deleted and wait for their Undo
export function useTransactionList<List extends Rows>(question: Question<List>, options?: AnswerOptions) {
  const { data, ...answer } = useAnswer(question, options);
  const deleted = useDeletedIds();
  const list = useMemo(() => data && pageWithout(data, (id) => deleted.has(id)), [data, deleted]);
  return { ...answer, data: list };
}
