import type { getNotifications } from '../api/notifications.ts';
import { joined, patch, takeFromPages } from './patch.ts';
import { queryClient } from './queryClient.ts';

// The notifications among the kept answers: the number on the bell, and every list of them (the dropdown, the pages).

const UNREAD = ['unread'];
const LISTS = ['notifications'];
type List = Awaited<ReturnType<typeof getNotifications>>;

// The number comes along with the answer about the session and with every list (listing can make the weekly summary). An API
// older than the app does not send it (undefined changes nothing): then it is asked for.
export const keepUnread = (count: number | undefined) => queryClient.setQueryData(UNREAD, count);

// Only a list that is really kept says the number: not one that was given up, or that belongs to the person before
queryClient.getQueryCache().subscribe((event) => {
  if (event.type !== 'updated' || event.action.type !== 'success' || event.action.manual || event.query.queryKey[0] !== LISTS[0]) return;
  keepUnread((event.query.state.data as List).meta.unreadNotifications);
});

// Each of these shows a change before the API has answered, and returns what takes it back
export const showUnread = (update: (count: number) => number) => patch(UNREAD, update);
const oneLess = (count: number) => Math.max(0, count - 1);

export function showRead(id: string) {
  const read = (list: List) => ({ ...list, items: list.items.map((item) => (item._id === id ? { ...item, read: true } : item)) });
  return joined(showUnread(oneLess), patch(LISTS, read));
}

export function showAllRead() {
  const read = (list: List) => ({ ...list, items: list.items.map((item) => ({ ...item, read: true })) });
  return joined(showUnread(() => 0), patch(LISTS, read));
}

export function showDeleted({ _id, read }: { _id: string; read: boolean }) {
  const gone = takeFromPages(LISTS, _id);
  return read ? gone : joined(showUnread(oneLess), gone);
}
