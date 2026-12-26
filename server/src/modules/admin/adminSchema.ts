import { z } from "zod";
import { say } from "../../core/errors.ts";
import { paging } from "../../core/fields.ts";
import { dateField, idField } from "../../core/http/answers.ts";
import { withId } from "../../core/http/params.ts";
import { Avatar } from "../users/userSchema.ts";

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

export const AdminUser = z
  .strictObject({
    _id: idField,
    name: z.string().meta({ example: "Minh Tri" }),
    email: z.string().meta({ example: "tri@example.com" }),
    avatar: Avatar.optional(),
    role: z.enum(["user", "admin"]).meta({ example: "user" }),
    status: z.enum(STATUSES).meta({ example: "active" }),
    createdAt: dateField,
    transactionCount: z.number().int().meta({ example: 128 }),
  })
  .meta({ id: "AdminUser", description: "A user as an admin sees it: no password hash, no preferences, no transactions (only their number)" });

const perDay = (count: number, description: string) =>
  z.array(z.strictObject({ date: z.string().meta({ example: "2026-10-31" }), count: z.number().int().meta({ example: count }) })).meta({ description });
export const AdminStats = z
  .strictObject({
    totalUsers: z.number().int().meta({ example: 42 }),
    activeUsers7d: z.number().int().meta({ description: "Users who added a transaction in the last 7 days", example: 17 }),
    totalTransactions: z.number().int().meta({ example: 3150 }),
    newUsersPerDay: perDay(3, "The last 30 days (Vietnam time), oldest first, today last; a day without sign-ups has count 0"),
    transactionsPerDay: perDay(54, "Same days as newUsersPerDay: transactions created that day"),
  })
  .meta({ id: "AdminStats" });
