import { z } from "zod";
import { deleted } from "../../core/http/answers.ts";
import { get, patch, remove, reply, type RouteGroup } from "../../core/http/route.ts";
import { Notification, listMeta, notificationId, unreadCount, updatedCount, whichNotifications } from "./notificationSchema.ts";
import * as notifications from "./notificationService.ts";

export const notificationRoutes: RouteGroup = {
  path: "/notifications",
  tag: "Notifications",
  description: "Budget warnings, reached goals, due bills and the weekly summary, made by the server",
  access: "user",
  changes: ["notifications"],
  routes: [
    get(
      "/",
      {
        summary: "List my notifications, newest first",
        description:
          'First creates this week\'s summary if there is none in the last 7 days and the user has at least one transaction that is not a savings line (and the "weekly" switch is on). There is no cron job, so listing is the moment the week is checked.',
        query: whichNotifications,
        answer: z.array(Notification),
        meta: listMeta,
        errors: ["VALIDATION_ERROR"],
      },
      async ({ userId, query }) => {
        const { items, meta } = await notifications.listNotifications(userId, query);
        return reply(items, meta);
      }
    ),
    get(
      "/unread-count",
      {
        summary: "How many notifications I have not read yet",
        description: "Cheap on purpose, the app asks for it every minute. It never creates a notification.",
        answer: unreadCount,
      },
      ({ userId }) => notifications.countUnread(userId)
    ),
    patch(
      "/read-all",
      {
        summary: "Mark all my notifications as read",
        description: "Answers how many were unread before.",
        answer: updatedCount,
      },
      ({ userId }) => notifications.markAllRead(userId)
    ),
    patch(
      "/:id/read",
      {
        summary: "Mark one notification as read",
        description: "Also fine when it was already read.",
        params: notificationId,
        answer: Notification,
        errors: ["NOTIFICATION_NOT_FOUND"],
      },
      ({ userId, params }) => notifications.markRead(userId, params.id)
    ),
    remove(
      "/:id",
      {
        summary: "Delete a notification",
        params: notificationId,
        answer: deleted,
        errors: ["NOTIFICATION_NOT_FOUND"],
      },
      ({ userId, params }) => notifications.deleteNotification(userId, params.id)
    ),
  ],
};
