import type { z } from "zod";
import { checkVersion } from "../../core/db/version.ts";
import { fail } from "../../core/errors.ts";
import { findUsualCategory } from "../categories/categoryService.ts";
import type { newTemplate, templateChanges } from "./templateSchema.ts";
import TransactionTemplate, { type TemplateDoc } from "./TransactionTemplate.ts";

// Shows the category's name, color, icon and type instead of just its id
const CATEGORY_FIELDS = "name color icon type";
const withCategory = (template: TemplateDoc) => template.populate("categoryId", CATEGORY_FIELDS);

// Filtering by userId as well means another user's template looks like it does not exist (404)
export async function getTemplate(userId: string, id: string): Promise<TemplateDoc> {
  const template = await TransactionTemplate.findOne({ _id: id, userId }).populate("categoryId", CATEGORY_FIELDS);
  if (!template) throw fail("TEMPLATE_NOT_FOUND", "Template not found");
  return template;
}

// Oldest first, so the chips of the quick add dialog keep their place
export const listTemplates = (userId: string) =>
  TransactionTemplate.find({ userId }).sort({ createdAt: 1, _id: 1 }).populate("categoryId", CATEGORY_FIELDS);

export async function createTemplate(userId: string, data: z.output<typeof newTemplate>) {
  await findUsualCategory(userId, data.categoryId);
  return withCategory(await TransactionTemplate.create({ ...data, userId }));
}

export async function updateTemplate(userId: string, id: string, { version, ...changes }: z.output<typeof templateChanges>) {
  const template = await getTemplate(userId, id);
  await checkVersion(template, version, () => template);
  if (changes.categoryId !== undefined) await findUsualCategory(userId, changes.categoryId);
  // populate again: the category may have changed
  return withCategory(await template.set(changes).save());
}

export async function deleteTemplate(userId: string, id: string) {
  const template = await getTemplate(userId, id);
  await template.deleteOne();
  return { _id: template._id };
}
