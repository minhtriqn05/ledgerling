import { z } from "zod";
import { amount, changes, id, name, note } from "../../core/fields.ts";
import { document } from "../../core/http/answers.ts";
import { withId } from "../../core/http/params.ts";
import { CategorySummary } from "../categories/categorySchema.ts";

const fields = {
  name: name(40).meta({ example: "Morning coffee" }),
  categoryId: id("Category").meta({ description: "Id of one of your categories", example: "6720b1b2c3d4e5f601234568" }),
  amount: amount.meta({ description: "In whole VND, 1 to 999,999,999,999", example: 35000 }),
  note: note.meta({ example: "Coffee" }),
};
export const newTemplate = z.object({ ...fields, note: fields.note.optional() });
export const templateChanges = changes({
  name: fields.name.optional(),
  categoryId: fields.categoryId.optional(),
  amount: fields.amount.optional(),
  note: fields.note.optional(),
});
export const templateId = withId("TEMPLATE_NOT_FOUND", "Template not found");

export const Template = document({
  name: z.string().meta({ example: "Morning coffee" }),
  category: CategorySummary.extend({ type: z.enum(["income", "expense"]) }),
  amount: z.number().meta({ description: "In VND", example: 35000 }),
  note: z.string().meta({ example: "Coffee" }),
}).meta({ id: "Template" });
