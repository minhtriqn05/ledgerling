import type { z } from "zod";
import { NAME_COLLATION } from "../../core/db/collation.ts";
import { checkVersion } from "../../core/db/version.ts";
import { fail } from "../../core/errors.ts";
import type { Language } from "../../core/languages.ts";
import Budget from "../budgets/Budget.ts";
import type { DebtKind } from "../debts/debtKinds.ts";
import RecurringRule from "../recurring/RecurringRule.ts";
import Transaction from "../transactions/Transaction.ts";
import TransactionTemplate from "../transactions/TransactionTemplate.ts";
import Category, { type CategoryDoc } from "./Category.ts";
import type { categoryChanges, newCategory, whichCategories } from "./categorySchema.ts";
import { DEFAULT_CATEGORIES, defaultCategoryDoc, type DefaultCategory } from "./defaultCategories.ts";

// The types a person sees and chooses. The savings category ("saving") only labels the savings lines, so it is left out
// of every list and every route that takes a category id.
const LISTED_TYPES = ["income", "expense", "debt"] as const;

// Every new account starts with the default categories, named in the language of the app at sign-up
export const createDefaultCategories = (userId: string, language: Language) =>
  Category.insertMany(DEFAULT_CATEGORIES.map((definition) => defaultCategoryDoc(definition, userId, language)));

// The comparison of the unique index (collation strength 2): case does not count, accents do
const sameName = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "accent" }) === 0;

// Adds the default categories an account does not have yet. Nothing the account has is changed or deleted: an older
// default that is not in the list any more (and its transactions) stays as it is.
// A system category counts as there when the account has one of its kind, whatever its name (a debt one may have been
// renamed); any other default when the account has a category of the same type and name.
export async function addMissingDefaults(userId: string, language: Language, defaults: readonly DefaultCategory[] = DEFAULT_CATEGORIES) {
  const existing = await Category.find({ userId }).select("name type debtKind system").lean();
  const has = (wanted: ReturnType<typeof defaultCategoryDoc>) =>
    existing.some((category) =>
      wanted.system
        ? category.system && category.type === wanted.type && (category.debtKind ?? null) === wanted.debtKind
        : category.type === wanted.type && sameName(category.name, wanted.name)
    );
  const missing = defaults.map((definition) => defaultCategoryDoc(definition, userId, language)).filter((wanted) => !has(wanted));
  if (missing.length > 0) await Category.insertMany(missing);
}

// The system category of a debt kind, or the savings category (type "saving", no debt kind).
// Every upgraded account has it and it cannot be deleted. An account that is not upgraded yet gets this one alone: the
// other new defaults wait for the upgrade, which knows the language of the app (requireAuth).
export async function findSystemCategory(userId: string, type: "debt" | "saving", debtKind: DebtKind | null, language: Language): Promise<CategoryDoc> {
  const find = () => Category.findOne({ userId, system: true, type, debtKind });
  const category = await find();
  if (category) return category;
  const wanted = DEFAULT_CATEGORIES.filter((one) => one.system && one.type === type && (one.debtKind ?? null) === debtKind);
  await addMissingDefaults(userId, language, wanted);
  return (await find())!;
}

const categoryNotFound = () => fail("CATEGORY_NOT_FOUND", "Category not found");
export const categoryNotAllowed = (message = "This category cannot be used here") => fail("CATEGORY_NOT_ALLOWED", message);

// The type and the debt kind of the category a request names. It must belong to the same user, otherwise it looks like it
// does not exist (404).
export async function findOwnedCategory(userId: string, id: string) {
  const category = await Category.findOne({ _id: id, userId }).select("type debtKind").lean();
  if (!category) throw categoryNotFound();
  return category;
}

// The same for what holds an income or an expense and nothing else (a recurring rule, a template, a bulk change): a debt
// payment needs its debt, and savings are set aside for a goal.
export async function findUsualCategory(userId: string, id: string) {
  const { type, ...category } = await findOwnedCategory(userId, id);
  if (type !== "income" && type !== "expense") throw categoryNotAllowed();
  return { ...category, type };
}

export const listCategories = (userId: string, { type }: z.output<typeof whichCategories>) =>
  Category.find({ userId, type: type ?? { $in: LISTED_TYPES } }).sort({ type: 1, name: 1 }).collation(NAME_COLLATION);

// Filtering by userId as well means another user's category looks like it does not exist (404).
// The hidden savings category is not found either.
export async function getCategory(userId: string, id: string): Promise<CategoryDoc> {
  const category = await Category.findOne({ _id: id, userId, type: { $in: LISTED_TYPES } });
  if (!category) throw categoryNotFound();
  return category;
}

async function refuseSameName(userId: string, { type, name }: { type: CategoryDoc["type"]; name: string }, except?: CategoryDoc) {
  const other = await Category.exists({ userId, type, name, ...(except && { _id: { $ne: except._id } }) }).collation(NAME_COLLATION);
  if (other) throw fail("CATEGORY_EXISTS", "Category already exists");
}

export async function createCategory(userId: string, { icon, ...fields }: z.output<typeof newCategory>) {
  await refuseSameName(userId, fields);
  return Category.create({ userId, ...fields, icon: icon ?? null });
}

export async function updateCategory(userId: string, id: string, { version, ...changes }: z.output<typeof categoryChanges>) {
  const category = await getCategory(userId, id);
  await checkVersion(category, version, () => category);
  if (changes.name !== undefined) await refuseSameName(userId, { type: category.type, name: changes.name }, category);
  return category.set(changes).save();
}

export async function deleteCategory(userId: string, id: string) {
  const category = await getCategory(userId, id);
  // The debt rules need Đi vay, Trả nợ, Cho vay and Thu nợ: they can be renamed, never deleted
  if (category.system) throw fail("CATEGORY_LOCKED", "This category is needed by the app and cannot be deleted");
  const own = { userId, categoryId: category._id };
  if (await Transaction.exists(own)) throw fail("CATEGORY_IN_USE", "Category still has transactions");
  if (await RecurringRule.exists(own)) throw fail("CATEGORY_HAS_RULES", "Category still has recurring rules");

  // A budget or a template means nothing without its category, so they go too
  await Budget.deleteMany(own);
  await TransactionTemplate.deleteMany(own);
  await category.deleteOne();
  return { _id: category._id };
}
