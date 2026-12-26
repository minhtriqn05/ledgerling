import { useState } from 'react';
import { hashKey, keepPreviousData, useQuery, type QueryKey } from '@tanstack/react-query';
import { getErrorMessage } from '../api/client.ts';
import { useOutbox } from '../outbox/outbox.ts';
import { withWaiting } from '../outbox/overlay.ts';
import { isNew, type Item } from './patch.ts';
import { queryClient } from './queryClient.ts';

export interface Question<Data> {
  key: QueryKey;
  load: () => Promise<Data>;
  passing?: boolean;
  goodFor?: number;
  askOnOpen?: boolean;
}
export interface AnswerOptions {
  keepPrevious?: boolean;
  enabled?: boolean;
  askEvery?: number;
}

// Shows an answer of the API: the kept one at once, the newest a moment later.
//   const { data, loading, error, reload } = useAnswer(budgetsOf(month));   // see queries.ts
// - data is null until there is something to show, and loading is true meanwhile. An answer that is on screen stays there
//   while a newer one is on its way. When that one fails, it is asked for again every few seconds (useLiveAnswers.ts).
// - error is the message to show, or ''. reload() asks again, e.g. for a "Try again" button, or waits for the request that is
//   on its way.
// - data has the transactions in it that wait on this device for the API (outbox/).
// - keepPrevious: when the question changes (another month, the next page of a list), the old answer stays until the new
//   one is there. changing is true meanwhile.
// - enabled: false waits with the question. askEvery: asks again every so many ms, while the tab is open.
export function useAnswer<Data>(question: Question<Data>, { keepPrevious = false, enabled = true, askEvery }: AnswerOptions = {}) {
  const { data, dataUpdatedAt, error, isFetching, isPlaceholderData, refetch } = useQuery(
    {
      ...asQuery(question),
      enabled,
      refetchOnMount: question.askOnOpen ?? true,
      refetchInterval: askEvery,
      placeholderData: keepPrevious ? keepPreviousData : undefined,
    },
    queryClient
  );
  const waiting = useOutbox();
  const key = useKeyShown(question.key, isPlaceholderData);
  const answeredAt = isPlaceholderData ? (queryClient.getQueryState(key)?.dataUpdatedAt ?? 0) : dataUpdatedAt;
  const empty = data === undefined;
  return {
    data: empty ? null : withWaiting(key, data, answeredAt, waiting),
    loading: empty && isFetching,
    error: empty && error && !isFetching ? getErrorMessage(error) : '',
    changing: isPlaceholderData,
    reload: () => refetch({ cancelRefetch: false }),
  };
}

// With keepPrevious, what is on screen can still be the answer to the question before
function useKeyShown(key: QueryKey, isBefore: boolean) {
  const [shown, setShown] = useState(key);
  if (isBefore) return shown;
  if (hashKey(shown) !== hashKey(key)) setShown(key);
  return key;
}

// The things that a form offers: the same answer without what is new and still being saved. The API would not know the id it
// has on screen.
export function useChoices<Choice extends Item>(question: Question<Choice[]>, options?: AnswerOptions) {
  const answer = useAnswer(question, options);
  return { ...answer, data: answer.data && answer.data.filter((item) => !isNew(item)) };
}

// An answer that nobody comes back to, like a search: it is not copied to the device and soon forgotten
const PASSING = { meta: { passing: true }, gcTime: 5 * 60 * 1000 };

// A question of queries.ts in the words of the library
const asQuery = <Data>({ key, load, passing, goodFor }: Question<Data>) => ({
  queryKey: key,
  queryFn: load,
  ...(passing && PASSING),
  ...(goodFor !== undefined && { staleTime: goodFor }),
});

// What belongs to the things on screen: with keepPrevious, the question before (the month, the page) while changing is true
export function useShown<Shown>(question: Shown, changing: boolean) {
  const [shown, setShown] = useState(question);
  if (!changing && shown !== question) setShown(question);
  return changing ? shown : question;
}

// Asks for what a page will show before it opens (config/pages.ts), unless it is there already
export function preload(questions: Question<unknown>[]) {
  questions.forEach((question) => void queryClient.prefetchQuery(asQuery(question)));
}
