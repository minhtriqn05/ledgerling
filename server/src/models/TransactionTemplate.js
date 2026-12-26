import mongoose from "mongoose";
import { publicJson } from "../utils/modelJson.js";

const templateSchema = new mongoose.Schema(
  {
    // Owner of the template; always taken from the token, never from the request body
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    // Always a category of the same user (checked by the service). The type of the transaction comes from it.
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true, index: true },
    // In VND
    amount: { type: Number, required: true, min: [0.000001, "Amount must be greater than 0"] },
    note: { type: String, default: "", trim: true, maxlength: 200 },
  },
  // Adds createdAt and updatedAt
  { timestamps: true }
);

templateSchema.set("toJSON", publicJson({ categoryId: "category" }));

export default mongoose.model("TransactionTemplate", templateSchema);
