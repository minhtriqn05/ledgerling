import { joined, patch, takeFromPages } from './patch.js';
import { queryClient } from './queryClient.js';

// The notifications among the kept answers: the number on the bell, and every list of them (the dropdown, the pages).

const UNREAD = ['unread'];
const LISTS = ['notifications'];

// The number comes along with the answer about the session and with every list (listing can make the weekly summary). An API
// older than the app does not send it (undefined changes nothing): then it is asked for.
export const keepUnread = (count) => queryClient.setQueryData(UNREAD, count);

// Only a list that is really kept says the number: not one that was given up, or that belongs to the person before
queryClient.getQueryCache().subscribe(({ type, action, query }) => {
  if (type !== 'updated' || action.type !== 'success' || action.manual || query.queryKey[0] !== LISTS[0]) return;
  keepUnread(query.state.data.meta.unreadNotifications);
});

// Each of these shows a change before the API has answered, and returns what takes it back
export const showUnread = (update) => patch(UNREAD, update);
const oneLess = (count) => Math.max(0, count - 1);

export function showRead(id) {
  const read = (list) => ({ ...list, items: list.items.map((item) => (item._id === id ? { ...item, read: true } : item)) });
  return joined(showUnread(oneLess), patch(LISTS, read));
}

export function showAllRead() {
  const read = (list) => ({ ...list, items: list.items.map((item) => ({ ...item, read: true })) });
  return joined(showUnread(() => 0), patch(LISTS, read));
}

export function showDeleted({ _id, read }) {
  const gone = takeFromPages(LISTS, _id);
  return read ? gone : joined(showUnread(oneLess), gone);
}
