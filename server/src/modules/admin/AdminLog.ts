import mongoose from "mongoose";
import { publicJson } from "../../core/db/modelJson.ts";

// What an admin did, with whom and when. Nothing in the app changes or deletes an entry; after a year the database does.
export const ADMIN_ACTIONS = [
  "disabled", "enabled", "signedOut", "linkMade", "deleted", "madeAdmin", "madeUser", "opened", "closed", "announced", "demoRefreshed",
] as const;
export type AdminAction = (typeof ADMIN_ACTIONS)[number];

const YEAR_SECONDS = 365 * 24 * 60 * 60;

const adminLogSchema = new mongoose.Schema(
  {
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    action: { type: String, enum: ADMIN_ACTIONS, required: true },
    // The names of that moment: an account may be gone or have another one by now
    admin: { type: String, required: true },
    person: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

adminLogSchema.index({ createdAt: -1 }, { expireAfterSeconds: YEAR_SECONDS });
adminLogSchema.set("toJSON", publicJson({}, (json) => {
  delete json.adminId;
  delete json.version;
}));

export default mongoose.model("AdminLog", adminLogSchema);
