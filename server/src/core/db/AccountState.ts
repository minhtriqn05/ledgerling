import mongoose from "mongoose";

// One small document per user, the first thing every write changes (change.ts): two writes of the same user can therefore
// never run through each other. Its number says how many writes there were, which makes it
// - the version of everything the user sees (core/http/etag.ts), and
// - the place of an event in the row of events (core/events/Event.ts).
const accountStateSchema = new mongoose.Schema({
  // The id of the user
  _id: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  seq: { type: Number, default: 0 },
  // With which version of the formula the months of the ledger were made; 0: never (modules/ledger/ledger.ts)
  ledger: { type: Number, default: 0 },
});

export default mongoose.model("AccountState", accountStateSchema);
