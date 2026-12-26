import { markAllRead } from '../../api/notifications.js';
import { showAllRead } from '../../data/notifications.js';
import { newestNotifications } from '../../data/queries.js';
import { useAnswer } from '../../data/useAnswer.js';
import { useQuickChange } from '../../hooks/useQuickChange.js';

// The notifications in the dropdown of the bell: { items, error, markAll }. They are asked for every time it opens, and
// the ones from the last time stay on screen until the answer is there. items is null until the first answer.
export function useNewestNotifications(open) {
  const quickChange = useQuickChange();
  const { data, error } = useAnswer(newestNotifications, { enabled: open });
  return { items: data?.items ?? null, error, markAll: () => quickChange(showAllRead, markAllRead) };
}
