import mongoose, { type HydratedDocumentFromSchema } from "mongoose";
import { accounts } from "../../core/auth/accounts.ts";
import { onceSaved } from "../../core/db/change.ts";
import { publicJson } from "../../core/db/modelJson.ts";
import { LANGUAGE_CODES } from "../../core/languages.ts";
import { isDemoEmail } from "../demo/demoAccount.ts";

export const THEMES = ["light", "dark", "system"] as const;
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
    avatar: { type: avatarSchema },
    // Stored in the JWT (as "tv"). Raising it makes every token issued before invalid, which logs out every device.
    tokenVersion: { type: Number, default: 0 },
    // "admin" can open the Admin pages (/api/admin/*). Nobody can become one through the API: see scripts/make-admin.ts.
    role: { type: String, enum: ["user", "admin"], default: "user" },
    // A "disabled" account cannot log in; disabling also raises tokenVersion so the tokens it already has stop working
    status: { type: String, enum: ["active", "disabled"], default: "active" },
    // How far the data of this account has been brought up to date with the app (upgradeService.ts). A new account starts at
    // the current version; an older one is upgraded once, on its first request that says its language (requireAuth).
    dataVersion: { type: Number, default: 0 },
    preferences: {
      theme: { type: String, enum: THEMES, default: "dark" },
      weekStartsOn: { type: String, enum: WEEK_STARTS, default: "monday" },
      // No default: until the user picks one, each device keeps the language it already has
      language: { type: String, enum: LANGUAGE_CODES },
      // One switch per kind of notification; an account made before this field existed counts as "all on"
      notifications: {
        budget: { type: Boolean, default: true },
        goals: { type: Boolean, default: true },
        recurring: { type: Boolean, default: true },
        weekly: { type: Boolean, default: true },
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
    for (const field of ["passwordHash", "tokenVersion", "dataVersion", "version"]) delete json[field];
    json.isDemo = isDemoEmail(String(json.email));
  })
);

export type UserDocument = HydratedDocumentFromSchema<typeof userSchema>;
export default mongoose.model("User", userSchema);
