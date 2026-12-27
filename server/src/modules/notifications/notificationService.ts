import type { z } from "zod";
import { together } from "../../core/db/change.ts";
import { findPage } from "../../core/db/paging.ts";
import { fail } from "../../core/errors.ts";
import { log } from "../../core/log.ts";
import Notification from "./Notification.ts";
import type { whichNotifications } from "./notificationSchema.ts";
import { ensureWeeklySummary } from "./weeklySummary.ts";

// Filtering by userId as well means another user's notification looks like it does not exist (404)
const notFound = () => fail("NOTIFICATION_NOT_FOUND", "Notification not found");

// meta also has the number for the bell: the weekly summary may just have changed it
export async function listNotifications(userId: string, { unread, ...paging }: z.output<typeof whichNotifications>) {
  // The list is worth more than its summary: without it, the week is looked at again the next time
  await ensureWeeklySummary(userId).catch((error) => log.error({ err: error }, "The weekly summary failed"));

  const filter = { userId, ...(unread && { read: false }) };
  const [{ items, meta }, { count }] = await together(
    () => findPage(Notification.find(filter).sort({ createdAt: -1, _id: -1 }), paging),
    () => countUnread(userId)
  );
  return { items, meta: { ...meta, unreadNotifications: count } };
}

export const countUnread = async (userId: string) => ({ count: await Notification.countDocuments({ userId, read: false }) });

export async function markRead(userId: string, id: string) {
  const notification = await Notification.findOneAndUpdate({ _id: id, userId }, { read: true }, { returnDocument: "after" });
  if (!notification) throw notFound();
  return notification;
}

// Returns how many notifications were unread before
export async function markAllRead(userId: string) {
  const { modifiedCount } = await Notification.updateMany({ userId, read: false }, { read: true });
  return { updated: modifiedCount };
}

export async function deleteNotification(userId: string, id: string) {
  const notification = await Notification.findOneAndDelete({ _id: id, userId });
  if (!notification) throw notFound();
  return { _id: notification._id };
}
