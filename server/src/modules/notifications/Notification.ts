import mongoose, { type HydratedDocumentFromSchema } from "mongoose";
import { publicJson } from "../../core/db/modelJson.ts";
import { versioned } from "../../core/db/version.ts";
import type { Switch } from "./switches.ts";

// Which switch in User.preferences.notifications turns each type off. null: nothing does, because it is about the account itself
// or comes from an admin (at most three a day).
export const SWITCH_OF_TYPE = {
  budget_warning: "budget",
  budget_over: "budget",
  goal_completed: "goals",
  recurring_created: "recurring",
  weekly_summary: "weekly",
  // Said by the clock (modules/reminders)
  entry_reminder: "entries",
  recurring_due: "recurring",
  debt_due: "debts",
  monthly_summary: "monthly",
  password_reset: null,
  announcement: null,
} as const satisfies Record<string, Switch | null>;
export type NotificationType = keyof typeof SWITCH_OF_TYPE;
export const NOTIFICATION_TYPES = Object.keys(SWITCH_OF_TYPE) as [NotificationType, ...NotificationType[]];

const notificationSchema = new mongoose.Schema(
  {
    // Owner of the notification; always taken from the token, never from the request body
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, required: true, enum: NOTIFICATION_TYPES },
    // English text for people reading the API; the client builds its own text from type + params
    title: { type: String, required: true, trim: true, maxlength: 100 },
    message: { type: String, required: true, trim: true, maxlength: 300 },
    // A path inside the app, like "/budgets?month=2026-10"
    link: { type: String, default: "", trim: true, maxlength: 200 },
    // The numbers and names the text was built from (percent, categoryName, count...)
    params: { type: mongoose.Schema.Types.Mixed, default: {} },
    read: { type: Boolean, default: false },
    // Says which event this notification is about, so the same event never notifies twice
    dedupeKey: { type: String, required: true, maxlength: 200 },
  },
  { timestamps: true, ...versioned }
);

// The database itself refuses a second notification for the same event
notificationSchema.index({ userId: 1, dedupeKey: 1 }, { unique: true });
// The list (newest first) and the unread count both filter by user and read
notificationSchema.index({ userId: 1, read: 1, createdAt: -1 });
// The list of all notifications (read or not), newest first
notificationSchema.index({ userId: 1, createdAt: -1 });

notificationSchema.set("toJSON", publicJson({}, (json) => delete json.dedupeKey));

export type NotificationDocument = HydratedDocumentFromSchema<typeof notificationSchema>;
export default mongoose.model("Notification", notificationSchema);
