import { z } from "zod";
import { say } from "../../core/errors.ts";
import { paging } from "../../core/fields.ts";
import { dateField, idField } from "../../core/http/answers.ts";
import { withId } from "../../core/http/params.ts";
import { Avatar, confirmation } from "../users/userSchema.ts";
import { ADMIN_ACTIONS } from "./AdminLog.ts";

const NOT_TEXT = say("VALIDATION_ERROR", "Search must be text");
const MAX_SEARCH_LENGTH = 100;
export const userList = z.object({
  q: z
    .string(NOT_TEXT)
    .trim()
    .max(MAX_SEARCH_LENGTH, say("VALIDATION_ERROR", `Search must be at most ${MAX_SEARCH_LENGTH} characters`))
    .optional()
    .meta({ description: "Part of the name or the email (case-insensitive)", example: "tri" }),
  ...paging(10, 50),
});

export const userParams = withId("USER_NOT_FOUND", "User not found");

const STATUSES = ["active", "disabled"] as const;
export const newStatus = z.object({
  status: z.enum(STATUSES, say("STATUS_INVALID", `Status must be one of ${STATUSES.join(", ")}`)).meta({ example: "disabled" }),
});
export type Status = (typeof STATUSES)[number];

const ROLES = ["user", "admin"] as const;
export const newRole = confirmation.extend({
  role: z.enum(ROLES, say("VALIDATION_ERROR", `Role must be one of ${ROLES.join(", ")}`)).meta({ example: "admin" }),
});

export const AdminUser = z
  .strictObject({
    _id: idField,
    name: z.string().meta({ example: "Minh Tri" }),
    email: z.string().meta({ example: "tri@example.com" }),
    avatar: Avatar.optional(),
    role: z.enum(ROLES).meta({ example: "user" }),
    isOwner: z.boolean().meta({ description: "An admin that no admin made (npm run make-admin). Nobody can change this account.", example: false }),
    isDemo: z.boolean().meta({ description: "The shared demo account, which an admin can only look at", example: false }),
    status: z.enum(STATUSES).meta({ example: "active" }),
    seenOn: z.string().optional().meta({ description: "The last day (Vietnam time) this account was used", example: "2026-10-31" }),
    createdAt: dateField,
    transactionCount: z.number().int().meta({ example: 128 }),
  })
  .meta({ id: "AdminUser", description: "A user as an admin sees it: no password hash, no preferences, no transactions (only their number)" });

const perDay = (count: number, description: string) =>
  z.array(z.strictObject({ date: z.string().meta({ example: "2026-10-31" }), count: z.number().int().meta({ example: count }) })).meta({ description });
export const AdminStats = z
  .strictObject({
    totalUsers: z.number().int().meta({ example: 42 }),
    seenToday: z.number().int().meta({ description: "Accounts that were used today (Vietnam time)", example: 3 }),
    activeUsers7d: z.number().int().meta({ description: "Users who added a transaction in the last 7 days", example: 17 }),
    totalTransactions: z.number().int().meta({ example: 3150 }),
    newUsersPerDay: perDay(3, "The last 30 days (Vietnam time), oldest first, today last; a day without sign-ups has count 0"),
    transactionsPerDay: perDay(54, "Same days as newUsersPerDay: transactions created that day"),
  })
  .meta({ id: "AdminStats" });

export const ResetLinkMade = z
  .strictObject({
    token: z.string().meta({ description: "Belongs behind the # of /reset-password in the app. Only this answer shows it." }),
    expiresAt: dateField,
  })
  .meta({ id: "ResetLink" });

const MAX_TITLE_LENGTH = 60;
const MAX_TEXT_LENGTH = 240;
const line = (max: number, what: string) => {
  const problem = say("VALIDATION_ERROR", `${what} must have 1 to ${max} characters`);
  return z.string(problem).trim().min(1, problem).max(max, problem);
};
export const newAnnouncement = z.object({
  title: line(MAX_TITLE_LENGTH, "Title").meta({ example: "Something new" }),
  text: line(MAX_TEXT_LENGTH, "Text").meta({ example: "Your book can now be saved as one file." }),
});

export const siteSettings = z.object({
  registrationOpen: z.boolean(say("VALIDATION_ERROR", "registrationOpen must be true or false")).meta({ example: true }),
});

const count = z.number().int();
export const AdminSite = z
  .strictObject({
    isOwner: z.boolean().meta({ description: "Whether the admin who asks may give and take the role", example: true }),
    registrationOpen: z.boolean().meta({ example: true }),
    storage: z
      .strictObject({
        used: count.meta({ example: 155000000 }),
        limit: count.meta({ example: 500000000 }),
        percent: count.meta({ example: 31 }),
        full: z.boolean().meta({ description: "From 80 percent on no new account is made", example: false }),
      })
      .meta({ description: "Bytes of the database, remembered for ten minutes" }),
    people: count.meta({ description: "Who a message to all would reach", example: 6 }),
    announcementsLeft: count.meta({ description: "At most 3 messages a day (Vietnam time)", example: 3 }),
  })
  .meta({ id: "AdminSite" });

export const adminLogList = z.object(paging(10, 50));
export const AdminLogEntry = z
  .strictObject({
    _id: idField,
    action: z.enum(ADMIN_ACTIONS).meta({ example: "linkMade" }),
    admin: z.string().meta({ description: "The name of the admin at that moment", example: "Minh Tri" }),
    person: z.string().optional().meta({ description: "Whose account it was, or the title of the message", example: "Thu Mai" }),
    createdAt: dateField,
  })
  .meta({ id: "AdminLogEntry", description: "Kept for a year. No route changes or deletes one." });
