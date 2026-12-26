import { z } from "zod";
import { say } from "../../core/errors.ts";
import { oneOf, paging } from "../../core/fields.ts";
import { document, paged } from "../../core/http/answers.ts";
import { withId } from "../../core/http/params.ts";
import { NOTIFICATION_TYPES } from "./Notification.ts";

export const whichNotifications = z.object({
  ...paging(20, 50),
  unread: oneOf(["true", "false"], say("VALIDATION_ERROR", "Unread must be true or false"))
    .optional()
    .transform((value) => value === "true")
    .meta({ description: '"true": only the ones that are not read yet' }),
});
export const notificationId = withId("NOTIFICATION_NOT_FOUND", "Notification not found");

export const Notification = document({
  type: z.enum(NOTIFICATION_TYPES).meta({ example: "budget_warning" }),
  title: z.string().meta({ description: "English text for people reading the API; the app writes its own from type and params", example: "Budget warning: Food" }),
  message: z.string().meta({ example: "Food has used 85% of its 2026-10 budget (4,250,000 VND of 5,000,000 VND)." }),
  link: z.string().meta({ description: "A path inside the app", example: "/budgets?month=2026-10" }),
  params: z.record(z.string(), z.unknown()).optional().meta({
    description: "The numbers and names of the text, if it has any",
    example: { categoryName: "Food", month: "2026-10", percent: 85, spent: 4250000, amount: 5000000 },
  }),
  read: z.boolean().meta({ example: false }),
}).meta({ id: "Notification" });

const count = (example: number) => z.number().int().meta({ example });
export const listMeta = paged.extend({ unreadNotifications: count(3).meta({ description: "All of the unread ones, for the bell" }) });
export const unreadCount = z.strictObject({ count: count(3) });
export const updatedCount = z.strictObject({ updated: count(3) });
