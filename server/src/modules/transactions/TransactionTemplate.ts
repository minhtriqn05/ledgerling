import mongoose, { type HydratedDocumentFromSchema } from "mongoose";
import { publicJson } from "../../core/db/modelJson.ts";
import { versioned } from "../../core/db/version.ts";

const ObjectId = mongoose.Schema.Types.ObjectId;

const templateSchema = new mongoose.Schema(
  {
    // Owner of the template; always taken from the token, never from the request body
    userId: { type: ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    // Always a category of the same user (checked by the service). The type of the transaction comes from it.
    categoryId: { type: ObjectId, ref: "Category", required: true },
    // In VND
    amount: { type: Number, required: true, min: [0.000001, "Amount must be greater than 0"] },
    note: { type: String, default: "", trim: true, maxlength: 200 },
  },
  { timestamps: true, ...versioned }
);

templateSchema.index({ userId: 1, createdAt: 1 });
templateSchema.set("toJSON", publicJson({ categoryId: "category" }));

export type TemplateDoc = HydratedDocumentFromSchema<typeof templateSchema>;
export default mongoose.model("TransactionTemplate", templateSchema);
