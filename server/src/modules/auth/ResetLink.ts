import mongoose from "mongoose";

// A link with which an admin lets somebody choose a new password (modules/admin). It works once, for half an hour, and only the
// hash of what stands in it is kept: who reads the database cannot use it.
const resetLinkSchema = new mongoose.Schema({
  // One for each account: a new link takes the place of the one before
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
});

// MongoDB takes away what is over
resetLinkSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("ResetLink", resetLinkSchema);
