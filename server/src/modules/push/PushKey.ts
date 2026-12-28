import mongoose from "mongoose";

// The pair of keys with which this server proves to the push services who it is (VAPID). There is one document.
const pushKeySchema = new mongoose.Schema({
  _id: { type: String, default: "vapid" },
  publicKey: { type: String, required: true },
  // Sealed (core/auth/seal.ts)
  privateKey: { type: String, required: true },
});

export default mongoose.model("PushKey", pushKeySchema);
