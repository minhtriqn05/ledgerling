import mongoose, { type InferSchemaType } from "mongoose";
import { LANGUAGE_CODES } from "../../core/languages.ts";

// A phone or a computer that shows the notifications of its user also while the app is closed.
const pushDeviceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    // Where the messages for this device are handed in: an address at Google, Mozilla, Microsoft or Apple. It says which device it
    // is, so somebody else who signs in on it takes it over.
    endpoint: { type: String, required: true, unique: true },
    // With these only the device itself can read a message, not the service that carries it
    keys: { p256dh: { type: String, required: true }, auth: { type: String, required: true } },
    // "Chrome · Android", for the log and for its owner
    name: { type: String, default: "" },
    language: { type: String, enum: LANGUAGE_CODES, required: true },
    // The token version it signed in with. When that has been raised ("log out of all devices", a new password, an admin), the
    // device is signed out, and gets nothing more.
    session: { type: Number, required: true },
    // When the app was last opened on it
    seenAt: { type: Date, default: Date.now },
    testedAt: { type: Date },
  },
  { versionKey: false }
);

pushDeviceSchema.index({ userId: 1, seenAt: -1 });

export type PushDeviceDoc = InferSchemaType<typeof pushDeviceSchema> & { _id: mongoose.Types.ObjectId };
export default mongoose.model("PushDevice", pushDeviceSchema);
