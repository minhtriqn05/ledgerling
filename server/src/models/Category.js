import mongoose from "mongoose";
import { DEBT_KINDS } from "../utils/debtKinds.js";

// income and expense are the usual groups. debt holds Đi vay, Trả nợ, Cho vay, Thu nợ and the user's own debt
// categories, each with one of the four debt kinds. saving is the one hidden category of the savings lines: it is never
// listed and never chosen by hand (see categoryService.js).
export const CATEGORY_TYPES = ["income", "expense", "debt", "saving"];

const categorySchema = new mongoose.Schema(
  {
    // Owner of the category; always taken from the token, never from the request body
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 30 },
    type: { type: String, required: true, enum: CATEGORY_TYPES },
    // How a debt category moves money (utils/debtKinds.js). Set for a debt category only, and locked like the type,
    // because it is copied into every transaction of the category.
    debtKind: {
      type: String,
      enum: DEBT_KINDS,
      default: null,
      validate: {
        validator(value) {
          return (this.type === "debt") === Boolean(value);
        },
        message: "A debt category needs a debt kind, and only a debt category has one",
      },
    },
    // A default that the debt and savings rules depend on (the four debt categories and the savings one).
    // It cannot be deleted; a debt one can be renamed. Only the server sets it.
    system: { type: Boolean, default: false },
    // Hex code like #FF7043
    color: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
    // An icon name like "utensils", or one emoji like "🍜" on older categories (checked by the request validation).
    // null = no icon chosen: the client guesses one from the name.
    icon: { type: String, default: null, maxlength: 30 },
  },
  // Adds createdAt and updatedAt
  { timestamps: true }
);

// A user cannot have two categories with the same name and type.
// Collation strength 2 ignores case, so "Food" and "food" count as the same name.
categorySchema.index(
  { userId: 1, type: 1, name: 1 },
  { unique: true, collation: { locale: "en", strength: 2 } }
);
// One system category of each kind per user (one Đi vay, one Trả nợ..., one savings category), even when two requests
// create them at the same moment. Partial: the user's own categories are not in this index.
categorySchema.index({ userId: 1, type: 1, debtKind: 1 }, { unique: true, partialFilterExpression: { system: true } });

// userId and __v are internal, so they never reach the client
categorySchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.userId;
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model("Category", categorySchema);
