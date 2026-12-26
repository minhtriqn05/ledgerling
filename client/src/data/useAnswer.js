import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getErrorMessage } from '../api/client.js';
import { isNew } from './patch.js';
import { queryClient } from './queryClient.js';

// Shows an answer of the API: the kept one at once, the newest a moment later.
//   const { data, loading, error, reload } = useAnswer(budgetsOf(month));   // see queries.js
// - data is null until there is something to show, and loading is true meanwhile. An answer that is on screen stays there
//   while a newer one is on its way. When that one fails, it is asked for again every few seconds (useLiveAnswers.js).
// - error is the message to show, or ''. reload() asks again, e.g. for a "Try again" button, or waits for the request that is
//   on its way.
// - keepPrevious: when the question changes (another month, the next page of a list), the old answer stays until the new
//   one is there. changing is true meanwhile.
// - enabled: false waits with the question. askEvery: asks again every so many ms, while the tab is open.
export function useAnswer(question, { keepPrevious = false, enabled = true, askEvery } = {}) {
  const { data, error, isFetching, isPlaceholderData, refetch } = useQuery(
    {
      ...asQuery(question),
      enabled,
      refetchOnMount: question.askOnOpen ?? true,
      refetchInterval: askEvery,
      placeholderData: keepPrevious ? keepPreviousData : undefined,
    },
    queryClient
  );
  const empty = data === undefined;
  return {
    data: empty ? null : data,
    loading: empty && isFetching,
    error: empty && error && !isFetching ? getErrorMessage(error) : '',
    changing: isPlaceholderData,
    reload: () => refetch({ cancelRefetch: false }),
  };
}

// The things that a form offers: the same answer without what is new and still being saved. The API would not know the id it
// has on screen.
export function useChoices(question) {
  const answer = useAnswer(question);
  return { ...answer, data: answer.data && answer.data.filter((item) => !isNew(item)) };
}

// An answer that nobody comes back to, like a search: it is not copied to the device and soon forgotten
const PASSING = { meta: { passing: true }, gcTime: 5 * 60 * 1000 };

// A question of queries.js in the words of the library
const asQuery = ({ key, load, passing, goodFor }) => ({
  queryKey: key,
  queryFn: load,
  ...(passing && PASSING),
  ...(goodFor !== undefined && { staleTime: goodFor }),
});

// What belongs to the things on screen: with keepPrevious, the question before (the month, the page) while changing is true
export function useShown(question, changing) {
  const [shown, setShown] = useState(question);
  if (!changing && shown !== question) setShown(question);
  return changing ? shown : question;
}

// Asks for what a page will show before it opens (config/pages.js), unless it is there already
export function preload(questions) {
  questions.forEach((question) => queryClient.prefetchQuery(asQuery(question)));
}
