import { z } from "zod";
import { paged } from "../../core/http/answers.ts";
import { get, reply, type RouteGroup } from "../../core/http/route.ts";
import { AdminLogEntry, AdminStats, AdminUser, adminLogList, userList } from "./adminSchema.ts";
import * as admin from "./adminService.ts";
import { readLog } from "./adminLogService.ts";
import { accountRoutes } from "./accountRoutes.ts";
import { siteRoutes } from "./siteRoutes.ts";

export const adminRoutes: RouteGroup = {
  path: "/admin",
  tag: "Admin",
  description:
    "Numbers, accounts and settings for the Admin page. Only for accounts with the role admin. The owner got it with npm run make-admin and can give it to others; no admin can do anything to the owner. What an admin does is written into a log.",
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
          "Name, email, role, status, creation date, the last day it was used and how many transactions each user has. It never returns a password hash or the content of a transaction.",
        query: userList,
        answer: z.array(AdminUser),
        meta: paged,
      },
      async ({ query }) => {
        const { items, meta } = await admin.listUsers(query);
        return reply(items, meta);
      }
    ),
    get(
      "/log",
      { summary: "What the admins did, newest first", query: adminLogList, answer: z.array(AdminLogEntry), meta: paged },
      async ({ query }) => {
        const { items, meta } = await readLog(query);
        return reply(items, meta);
      }
    ),
    ...accountRoutes,
    ...siteRoutes,
  ],
};
