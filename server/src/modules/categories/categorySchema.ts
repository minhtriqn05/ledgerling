import { z } from "zod";
import { say } from "../../core/errors.ts";
import { changes, color, locked, name, oneOf } from "../../core/fields.ts";
import { withId } from "../../core/http/params.ts";
import { document, idField } from "../../core/http/answers.ts";
import { DEBT_KINDS } from "../debts/debtKinds.ts";
import { CATEGORY_ICON_NAMES } from "./categoryIcons.ts";

// The savings category is made by the app only, so "saving" is not one of the types a request can name
const type = oneOf(["income", "expense", "debt"], say("TYPE_INVALID", "Type must be income, expense or debt")).meta({ example: "expense" });

const ICON = say("ICON_INVALID", "Icon must be an icon name or a single emoji");
const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });
// One emoji = exactly one visible character (a flag or "👨‍👩‍👧" is one too) that is a pictograph, so "ab" or "7" are refused
const isOneEmoji = (text: string) =>
  text.length <= 16 && [...graphemes.segment(text)].length === 1 && /\p{Extended_Pictographic}/u.test(text);

const icon = z
  .union([z.literal(""), z.null(), z.string().trim().refine((text) => CATEGORY_ICON_NAMES.includes(text) || isOneEmoji(text), ICON)], ICON)
  .transform((value) => value || null)
  .meta({
    description:
      'An icon name of the app (utensils, coffee, bus, car...; the full list is in server/src/modules/categories/categoryIcons.ts) or one emoji (kept for older clients). null or "" means no icon: the app then picks one from the name.',
    example: "utensils",
  });

const DEBT_KIND_TEXT = "Required for a debt category, refused for any other: which of the four debt kinds it works as";
export const newCategory = z
  .object({ name: name(30).meta({ example: "Food" }), type, color, debtKind: z.unknown().optional().meta({ description: DEBT_KIND_TEXT, enum: DEBT_KINDS }), icon: icon.optional() })
  .transform(({ debtKind, ...category }, { addIssue }) => {
    const isDebt = category.type === "debt";
    const isKind = DEBT_KINDS.includes(debtKind as never);
    if (isDebt ? isKind : debtKind === undefined || debtKind === null) return { ...category, debtKind: isDebt ? (debtKind as (typeof DEBT_KINDS)[number]) : null };
    addIssue({
      code: "custom",
      path: ["debtKind"],
      message: say("DEBT_KIND_INVALID", isDebt ? `A debt category works as one of ${DEBT_KINDS.join(", ")}` : "Only a debt category has a debt kind"),
    });
    return z.NEVER;
  });

// type and debtKind are copied into every transaction of the category, so they stay as they are
const TYPE_LOCKED = say("TYPE_LOCKED", "Type cannot be changed");
export const categoryChanges = changes({
  type: locked(TYPE_LOCKED),
  debtKind: locked(TYPE_LOCKED),
  name: name(30).meta({ example: "Eating out" }).optional(),
  color: color.optional(),
  icon: icon.optional(),
});

export const categoryId = withId("CATEGORY_NOT_FOUND", "Category not found");
export const whichCategories = z.object({ type: type.optional() });

// What a transaction, a budget or a rule shows of its category, instead of just its id
export const CategorySummary = z
  .strictObject({
    _id: idField,
    name: z.string().meta({ example: "Food" }),
    color: z.string().meta({ example: "#FF7043" }),
    icon: z.string().nullable().meta({ example: "utensils" }),
  })
  .meta({ id: "CategorySummary" });

export const Category = document({
  name: z.string().meta({ example: "Food" }),
  type,
  debtKind: z.enum(DEBT_KINDS).nullable().meta({
    description: "How a debt category moves money: lend and repay take money out of the wallet, borrow and collect bring it in. null for income and expense.",
    example: null,
  }),
  system: z.boolean().meta({ description: "A default the debt rules need (Cho vay, Đi vay, Thu nợ, Trả nợ): it can be renamed but not deleted", example: false }),
  color: z.string().meta({ example: "#FF7043" }),
  icon: z.string().nullable().meta({ description: "An icon name such as utensils, an emoji on older categories, or null when none was chosen", example: "utensils" }),
}).meta({ id: "Category" });
