import { z } from "zod";
import { say } from "../../core/errors.ts";
import { name } from "../../core/fields.ts";
import { dateField, idField } from "../../core/http/answers.ts";
import { LANGUAGE_CODES } from "../../core/languages.ts";
import { Budget } from "../budgets/budgetSchema.ts";
import { CATEGORY_TYPES } from "../categories/Category.ts";
import { Category } from "../categories/categorySchema.ts";
import { PRESET_AVATAR_IDS, checkPhoto, type PresetAvatarId } from "./avatars.ts";
import { THEMES, WEEK_STARTS } from "./User.ts";

// ----- What a request may send -----

// Passwords are never trimmed: spaces may be part of one. bcrypt only uses the first 72 bytes.
const text = (code: "PASSWORD_REQUIRED" | "CURRENT_PASSWORD_REQUIRED", problem: string) => z.string(say(code, problem)).min(1, say(code, problem));
export const anyPassword = text("PASSWORD_REQUIRED", "Password is required").meta({ example: "secret123" });
export const TOO_LONG = say("PASSWORD_TOO_LONG", "Password must be at most 72 characters");
const TOO_SHORT = say("NEW_PASSWORD_TOO_SHORT", "New password must be at least 8 characters");

export const userName = name(50).meta({ example: "Minh Tri" });
export const newName = z.object({ name: userName });
export const confirmation = z.object({ password: anyPassword });
export const newPassword = z
  .object({
    currentPassword: text("CURRENT_PASSWORD_REQUIRED", "Current password is required").meta({ example: "secret123" }),
    newPassword: z.string(TOO_SHORT).min(8, TOO_SHORT).max(72, TOO_LONG).meta({ example: "a-better-secret" }),
  })
  .refine((body) => body.newPassword !== body.currentPassword, say("PASSWORD_UNCHANGED", "New password must be different from the current one"));

const NO_PHOTO = say("INVALID_AVATAR_IMAGE", "The photo must be a JPEG, PNG or WebP image");
const photo = z.string(NO_PHOTO).superRefine((dataUrl, context) => {
  const found = checkPhoto(dataUrl);
  if (found === "too big") context.addIssue({ code: "custom", message: say("PAYLOAD_TOO_LARGE", "Request body is too large") });
  if (found === "not a photo") context.addIssue({ code: "custom", message: NO_PHOTO });
});
const PRESETS = PRESET_AVATAR_IDS as [PresetAvatarId, ...PresetAvatarId[]];
export const newAvatar = z.discriminatedUnion(
  "type",
  [
    z.object({ type: z.literal("preset"), value: z.enum(PRESETS, say("INVALID_AVATAR", "Unknown avatar")).meta({ example: "panda" }) }),
    z.object({ type: z.literal("upload"), value: photo.meta({ description: "A data URL of a JPEG, PNG or WebP photo, at most 120 kB" }) }),
  ],
  say("INVALID_AVATAR", "Avatar type must be preset or upload")
);

const NOTHING = say("VALIDATION_ERROR", "Nothing to update");
const oneOf = <const Words extends readonly [string, ...string[]]>(label: string, words: Words) =>
  z.enum(words, say("VALIDATION_ERROR", `${label} must be one of ${words.join(", ")}`));
export const language = oneOf("Language", LANGUAGE_CODES);

// An object whose other fields are a mistake of the client, with the message that says which ones there are
function only<Shape extends z.ZodRawShape>(shape: Shape, unknown: string, notAnObject: string) {
  return z
    .strictObject(shape, { error: ({ code }) => say("VALIDATION_ERROR", code === "unrecognized_keys" ? unknown : notAnObject) })
    .refine((body) => Object.keys(body).length > 0, NOTHING);
}

const SWITCHES = {
  budget: "Budget warnings (80%) and over-budget alerts (100%)",
  goals: "A savings goal was reached",
  recurring: "Recurring transactions were added",
  weekly: "The weekly summary",
} as const;
type Switch = keyof typeof SWITCHES;
const switches = Object.fromEntries(
  Object.entries(SWITCHES).map(([key, description]) => [
    key,
    z.boolean(say("VALIDATION_ERROR", `Notification setting "${key}" must be true or false`)).optional().meta({ description }),
  ])
) as Record<Switch, z.ZodOptional<z.ZodBoolean>>;

export const newPreferences = only(
  {
    notifications: only(switches, `Notifications can only have ${Object.keys(SWITCHES).join(", ")}`, "Notifications must be an object").optional(),
    theme: oneOf("Theme", THEMES).optional().meta({ description: "system follows the device" }),
    weekStartsOn: oneOf("weekStartsOn", WEEK_STARTS).optional().meta({ description: "The first column of the calendar in Reports" }),
    language: language.optional().meta({ description: "The app opens in this language on every device" }),
  },
  "Only notifications, theme, weekStartsOn, language can be changed",
  "Nothing to update"
);

// ----- What the API answers -----

export const Avatar = z.strictObject({
  type: z.enum(["preset", "upload"]).meta({ example: "preset" }),
  value: z.string().meta({
    description: "preset: the id of a ready-made avatar, for example cat, panda, cupcake, cloud or robot (32 in four groups: animals, food, nature, fun). upload: a data URL of a photo.",
    example: "panda",
  }),
});

const flag = z.boolean().meta({ example: true });
export const User = z
  .strictObject({
    _id: idField,
    name: z.string().meta({ example: "Minh Tri" }),
    email: z.string().meta({ example: "tri@example.com" }),
    role: z.enum(["user", "admin"]).meta({ description: "Only an admin can open the Admin pages", example: "user" }),
    status: z.enum(["active", "disabled"]).meta({ description: "A disabled account cannot log in", example: "active" }),
    avatar: Avatar.optional(),
    isDemo: z.boolean().meta({
      description: "true for the shared demo account (demo@example.com): the app hides the password, sessions and delete-account settings",
      example: false,
    }),
    preferences: z.strictObject({
      theme: z.enum(THEMES).meta({ example: "dark" }),
      weekStartsOn: z.enum(WEEK_STARTS).meta({ example: "monday" }),
      language: z.enum(LANGUAGE_CODES).optional().meta({ description: "Absent until the user picks one", example: "vi" }),
      notifications: z
        .strictObject({ budget: flag, goals: flag, recurring: flag, weekly: flag })
        .meta({ description: "false = that kind of notification is never created. All true by default." }),
    }),
    createdAt: dateField,
    updatedAt: dateField,
  })
  .meta({ id: "User" });

export const deletedAccount = z.strictObject({ deleted: z.literal(true) });

// Everything a user owns. The lists hold the same documents as their own routes, but not what is worked out from them.
const anything = z.array(z.looseObject({ _id: idField }));
export const Export = z.strictObject({
  exportedAt: z.iso.datetime(),
  profile: User,
  // With the one the app makes for the savings lines, which no other route shows
  categories: z.array(Category.extend({ type: z.enum(CATEGORY_TYPES) })),
  transactions: anything,
  budgets: anything.meta({ description: `Like ${Budget.meta()?.id ?? "Budget"}, without what was spent` }),
  recurringRules: anything,
  goals: anything,
  templates: anything,
  wallets: anything,
  transfers: anything,
  debts: anything,
});
