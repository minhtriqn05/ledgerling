import { z } from "zod";
import { disconnectUser } from "../../core/events/realtime.ts";
import { afterAnswer } from "../../core/http/afterAnswer.ts";
import { paged } from "../../core/http/answers.ts";
import { get, patch, reply, type RouteGroup } from "../../core/http/route.ts";
import { AdminStats, AdminUser, newStatus, userList, userParams } from "./adminSchema.ts";
import * as admin from "./adminService.ts";

export const adminRoutes: RouteGroup = {
  path: "/admin",
  tag: "Admin",
  description: "Numbers and accounts for the Admin page. Only for accounts with the role admin, which no route can give (npm run make-admin).",
  access: "admin",
  routes: [
    get(
      "/stats",
      {
        summary: "Numbers for the Admin page",
        description:
          'Totals and the last 30 days (Vietnam time, today included, one entry per day). It holds counts only, never data of a user. An "active" user added at least one transaction in the last 7 days.',
        answer: AdminStats,
      },
      () => admin.getStats()
    ),
    get(
      "/users",
      {
        summary: "List the accounts, newest first",
        description:
          "Name, email, role, status, creation date and how many transactions each user has. It never returns a password hash or the content of a transaction.",
        query: userList,
        answer: z.array(AdminUser),
        meta: paged,
      },
      async ({ query }) => {
        const { items, meta } = await admin.listUsers(query);
        return reply(items, meta);
      }
    ),
    patch(
      "/users/:id/status",
      {
        summary: "Disable or enable an account",
        description:
          'Disabling raises the token version of the user, so every token the user already has stops working (401), and the user cannot log in (403 "Account disabled") until the account is enabled again. You cannot disable yourself or another admin.',
        params: userParams,
        body: newStatus,
        answer: AdminUser,
        errors: ["STATUS_INVALID", "USER_NOT_FOUND", "CANNOT_DISABLE_SELF", "CANNOT_DISABLE_ADMIN"],
        whose: ({ params }) => params.id,
      },
      async ({ userId, params: { id }, body: { status }, res }) => {
        const user = await admin.setUserStatus(userId, id, status);
        if (status === "disabled") afterAnswer(res, () => disconnectUser(id));
        return user;
      }
    ),
  ],
};
