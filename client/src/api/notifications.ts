import { call, callForAll } from './call.ts';
import type { Preferences } from './types.ts';

// The /notifications endpoints (docs/api-plan.md, "Notifications") and the switches of the notifications

export interface NotificationsOptions {
  page?: number;
  limit?: number;
  unread?: boolean; // true: only the unread ones
}

// One page, newest first. Asking for it also makes the weekly summary when it is due. meta.unreadNotifications: the number
// for the bell.
export async function getNotifications({ page = 1, limit = 20, unread = false }: NotificationsOptions = {}) {
  const { data, meta } = await callForAll('GET /notifications', { query: { page, limit, ...(unread && { unread }) } });
  return { items: data, meta };
}

// The app asks for it every minute while there is no live connection (data/useUnread.ts)
export async function getUnreadCount() {
  return (await call('GET /notifications/unread-count')).count;
}

export const markRead = (id: string) => call('PATCH /notifications/{id}/read', { path: { id } });
export const markAllRead = () => call('PATCH /notifications/read-all');
export const deleteNotification = (id: string) => call('DELETE /notifications/{id}', { path: { id } });

// notifications: the switches to change, e.g. { budget: false }
export const updateNotificationSettings = (notifications: Partial<Preferences['notifications']>) =>
  call('PATCH /users/me/preferences', { body: { notifications } });
