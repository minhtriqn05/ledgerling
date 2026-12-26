import mongoose, { type InferSchemaType } from "mongoose";

// What happened to the data of a user, saved in the same transaction as the change itself: an event is there exactly when
// its change is. The other parts of the app read them (events.ts), and a device that was away asks for what it missed.
const eventSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  // The number of the write (core/db/AccountState.ts)
  seq: { type: Number, required: true },
  type: { type: String, required: true },
  data: { type: mongoose.Schema.Types.Mixed, default: {} },
  at: { type: Date, default: Date.now },
  // false while there is still something to do for it: the server stopped, or it failed
  done: { type: Boolean, default: false },
  tries: { type: Number, default: 0 },
});

eventSchema.index({ userId: 1, seq: 1 });
// What a stopped server left behind. Partial: hardly ever more than a few.
eventSchema.index({ at: 1 }, { partialFilterExpression: { done: false }, name: "openEvents" });
// Two weeks: a device that was away longer loads everything again
eventSchema.index({ at: 1 }, { expireAfterSeconds: 14 * 24 * 60 * 60, name: "oldEvents" });

export type EventDoc = InferSchemaType<typeof eventSchema> & { _id: mongoose.Types.ObjectId };
export default mongoose.model("Event", eventSchema);
