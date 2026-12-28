import mongoose from "mongoose";

// What an admin sets for the whole site. One document; before the first change there is none, and everything is as usual.
const siteSchema = new mongoose.Schema({
  _id: { type: String, default: "site" },
  registrationOpen: { type: Boolean, default: true },
});

export default mongoose.model("Site", siteSchema);
