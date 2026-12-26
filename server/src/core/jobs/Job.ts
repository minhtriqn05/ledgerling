import mongoose, { type InferSchemaType } from "mongoose";

// Work that nobody waits for in front of the screen (jobs.ts). It stands in the database: a server that falls asleep or is
// replaced in the middle of it leaves it to the next one.
const jobSchema = new mongoose.Schema({
  type: { type: String, required: true },
  data: { type: mongoose.Schema.Types.Mixed, default: {} },
  // waiting: may be taken from runAt on. running: taken until leasedUntil; when that has passed, its server is gone and
  // another one takes it. failed: given up after the last try, and kept so that somebody can look at it.
  state: { type: String, enum: ["waiting", "running", "done", "failed"], default: "waiting" },
  runAt: { type: Date, default: Date.now },
  leasedUntil: { type: Date },
  tries: { type: Number, default: 0 },
  error: { type: String },
  // The same work is not added twice while it is still waiting
  key: { type: String, required: true },
  doneAt: { type: Date },
});

jobSchema.index({ state: 1, runAt: 1 });
jobSchema.index({ key: 1 }, { unique: true, partialFilterExpression: { state: "waiting" } });
jobSchema.index({ doneAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

export type JobDoc = InferSchemaType<typeof jobSchema> & { _id: mongoose.Types.ObjectId };
export default mongoose.model("Job", jobSchema);
