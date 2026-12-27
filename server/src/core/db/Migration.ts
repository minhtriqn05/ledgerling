import mongoose from "mongoose";

// Which migrations this database has had (scripts/migrate.ts). _id is the name of the file, like "001-unused-indexes".
const migrationSchema = new mongoose.Schema({
  _id: { type: String },
  appliedAt: { type: Date, default: Date.now },
  result: { type: String },
});

export default mongoose.model("Migration", migrationSchema);
