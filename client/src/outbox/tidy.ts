import { queryClient } from '../data/queryClient.ts';
import { whenIdle } from '../utils/whenIdle.ts';
import { changeOutbox, waitingEntries } from './outbox.ts';
import { isShownWith } from './overlay.ts';

// A change the API has taken counts until every kept answer that shows it is newer than that. A month nobody opens again keeps its old
// answer for a week, so there is a limit too: such an answer is asked for again before anybody can read much of it.
const MOST_SENT = 200;

function oldestAnswer() {
  const kept = queryClient.getQueryCache().findAll({ predicate: ({ queryKey, state }) => isShownWith(queryKey) && state.data !== undefined });
  return Math.min(...kept.map(({ state }) => state.dataUpdatedAt));
}

function tidy() {
  const sent = waitingEntries().filter(({ state }) => state === 'sent');
  const oldest = oldestAnswer();
  const over = new Set(sent.filter(({ sentAt }, index) => (sentAt ?? 0) <= oldest || index < sent.length - MOST_SENT).map(({ id }) => id));
  if (over.size > 0) void changeOutbox((entries) => entries.filter(({ id }) => !over.has(id)));
}

// Looks after every answer, when the browser has a moment
export const keepOutboxTidy = () =>
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success' || event.action.manual) return;
    if (waitingEntries().some(({ state }) => state === 'sent')) whenIdle(tidy);
  });
