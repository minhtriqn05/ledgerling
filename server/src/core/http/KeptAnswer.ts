import mongoose, { type InferSchemaType } from "mongoose";

// The answer of a request that made something, for the same request sent again (idempotency.ts)
const DAY_SECONDS = 24 * 60 * 60;
const keptAnswerSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  key: { type: String, required: true },
  // What was asked: another request under the same key is a mistake of the client
  asked: { type: String, required: true },
  status: { type: Number, required: true },
  answer: { type: String, required: true },
  at: { type: Date, default: Date.now, expires: DAY_SECONDS },
});
keptAnswerSchema.index({ userId: 1, key: 1 }, { unique: true });

export type KeptAnswerDoc = InferSchemaType<typeof keptAnswerSchema>;
export default mongoose.model("KeptAnswer", keptAnswerSchema);
