import mongoose, { type HydratedDocumentFromSchema } from "mongoose";
import { accounts } from "../../core/auth/accounts.ts";
import { onceSaved } from "../../core/db/change.ts";
import { publicJson } from "../../core/db/modelJson.ts";
import { LANGUAGE_CODES } from "../../core/languages.ts";
import { isDemoEmail } from "../demo/demoAccount.ts";
import { ENTRY_HOURS, SWITCHES, USUAL_ENTRY_HOUR, type Switch } from "../notifications/switches.ts";

export const THEMES = ["light", "dark", "system"] as const;
// The light over the scenes of the app: the hour of the day, or always the same one
export const DAYLIGHTS = ["hour", "dawn", "noon", "dusk"] as const;
export const WEEK_STARTS = ["monday", "sunday"] as const;

// The picture of the user. "preset" = the id of a ready-made avatar (avatars.ts), "upload" = a data URL of the user's own
// photo (a 256x256 WebP made by the app). No avatar at all = the app shows the first letter of the name.
const avatarSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["preset", "upload"], required: true },
    value: { type: String, required: true },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 50 },
    // unique builds a MongoDB index, so the database itself rejects a second account with the same email
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Only the bcrypt hash is stored, never the password
    passwordHash: { type: String, required: true },
    // The hash of the code that opens the account when the password is forgotten (core/auth/recoveryCode.ts). An account from before
    // there were any has none until its owner makes one.
    recoveryHash: { type: String },
    avatar: { type: avatarSchema },
    // Stored in the JWT (as "tv"). Raising it makes every token issued before invalid, which logs out every device.
    tokenVersion: { type: Number, default: 0 },
    // "admin" can open the Admin pages (/api/admin/*). The first one is made by scripts/make-admin.ts and is the owner of the site;
    // the owner can give the role to others in the app, and they have the owner in adminBy.
    role: { type: String, enum: ["user", "admin"], default: "user" },
    adminBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    // A "disabled" account cannot log in; disabling also raises tokenVersion so the tokens it already has stop working
    status: { type: String, enum: ["active", "disabled"], default: "active" },
    // How far the data of this account has been brought up to date with the app (upgradeService.ts). A new account starts at
    // the current version; an older one is upgraded once, on its first request that says its language (requireAuth).
    dataVersion: { type: Number, default: 0 },
    // The last day (in Vietnam) on which the account was used, like "2026-12-27"
    seenOn: { type: String },
    // When its owner last took a copy of everything home
    lastBackupAt: { type: Date },
    preferences: {
      theme: { type: String, enum: THEMES, default: "system" },
      daylight: { type: String, enum: DAYLIGHTS, default: "hour" },
      weekStartsOn: { type: String, enum: WEEK_STARTS, default: "monday" },
      // No default: until the user picks one, each device keeps the language it already has
      language: { type: String, enum: LANGUAGE_CODES },
      // One switch per kind of notification, and the hour at which the app asks for what was not written down
      notifications: {
        ...Object.fromEntries(Object.entries(SWITCHES).map(([name, isOn]) => [name, { type: Boolean, default: isOn }])) as Record<Switch, { type: BooleanConstructor; default: boolean }>,
        entryHour: { type: Number, enum: ENTRY_HOURS, default: USUAL_ENTRY_HOUR },
      },
    },
  },
  { timestamps: true }
);

// The Admin page: the newest accounts first, and the accounts made per day
userSchema.index({ createdAt: -1, _id: -1 });

// requireAuth remembers who a token belongs to for a moment. After any change of the account it reads the user again: a new
// password, "log out of all devices", a disabled or deleted account and a new language apply at once. Here and not in the
// services, so no change can forget it.
userSchema.post("save", (user) => onceSaved(() => accounts.forget(user.id)));
userSchema.post(/^(update|delete|findOneAnd)/, function forgetAccount(this: unknown) {
  const id = this instanceof mongoose.Query ? this.getFilter()._id : (this as { _id?: unknown })._id;
  // Found by something else than its id, like the email: all of them
  onceSaved(() => (id ? accounts.forget(String(id)) : accounts.clear()));
});

// Runs whenever a user is turned into JSON, so the password hash and the versions never reach the client. The app hides the
// settings that would lock other visitors out of the shared demo account (isDemo).
userSchema.set(
  "toJSON",
  publicJson({}, (json) => {
    json.hasRecoveryCode = Boolean(json.recoveryHash);
    for (const field of ["passwordHash", "recoveryHash", "tokenVersion", "dataVersion", "version", "adminBy", "seenOn"]) delete json[field];
    json.isDemo = isDemoEmail(String(json.email));
  })
);

export type UserDocument = HydratedDocumentFromSchema<typeof userSchema>;
export default mongoose.model("User", userSchema);
