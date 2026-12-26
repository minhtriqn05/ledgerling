import Category from "../models/Category.js";
import Transaction from "../models/Transaction.js";
import Budget from "../models/Budget.js";
import RecurringRule from "../models/RecurringRule.js";
import TransactionTemplate from "../models/TransactionTemplate.js";
import { httpError } from "../utils/httpError.js";
import { DEFAULT_CATEGORIES, defaultCategoryDoc } from "../utils/defaultCategories.js";
import { isOnlyDuplicates } from "../utils/mongoErrors.js";

// Same case-insensitive comparison as the unique index on the model
const NAME_COLLATION = { locale: "en", strength: 2 };

// The types a person sees and chooses. The savings category ("saving") only labels the savings lines, so it is left out
// of every list and every route that takes a category id.
const LISTED_TYPES = ["income", "expense", "debt"];

// Every new account starts with the default categories, named in the language of the app at sign-up
export async function createDefaultCategories(userId, language) {
  return Category.insertMany(DEFAULT_CATEGORIES.map((definition) => defaultCategoryDoc(definition, userId, language)));
}

// The comparison of the unique index (collation strength 2): case does not count, accents do
const sameName = (a, b) => a.localeCompare(b, "en", { sensitivity: "accent" }) === 0;

// Adds the default categories an account does not have yet. Nothing the account has is changed or deleted: an older
// default that is not in the list any more (and its transactions) stays as it is.
// A system category counts as there when the account has one of its kind, whatever its name (a debt one may have been
// renamed); any other default when the account has a category of the same type and name.
// Safe to run twice at the same moment: the unique indexes refuse the second copy, and that error is ignored.
export async function addMissingDefaults(userId, language, defaults = DEFAULT_CATEGORIES) {
  const existing = await Category.find({ userId }).select("name type debtKind system").lean();
  const has = (doc) =>
    existing.some((category) =>
      doc.system
        ? category.system && category.type === doc.type && (category.debtKind ?? null) === doc.debtKind
        : category.type === doc.type && sameName(category.name, doc.name)
    );
  const missing = defaults.map((definition) => defaultCategoryDoc(definition, userId, language)).filter((doc) => !has(doc));
  if (missing.length === 0) return;

  try {
    await Category.insertMany(missing, { ordered: false });
  } catch (err) {
    if (!isOnlyDuplicates(err)) throw err;
  }
}

// The system category of a debt kind, or the savings category (type "saving", no debt kind).
// Every upgraded account has it and it cannot be deleted. An account that is not upgraded yet gets this one alone: the
// other new defaults wait for the upgrade, which knows the language of the app (requireAuth).
export async function findSystemCategory(userId, type, debtKind = null, language) {
  const filter = { userId, system: true, type, debtKind };
  const category = await Category.findOne(filter);
  if (category) return category;
  const wanted = DEFAULT_CATEGORIES.filter((one) => one.system && one.type === type && (one.debtKind ?? null) === debtKind);
  await addMissingDefaults(userId, language, wanted);
  return Category.findOne(filter);
}

const categoryNotFound = () => httpError(404, "Category not found", "CATEGORY_NOT_FOUND");
export const categoryNotAllowed = (message = "This category cannot be used here") => httpError(400, message, "CATEGORY_NOT_ALLOWED");

// The type and the debt kind of the category a request names. It must belong to the same user, otherwise it looks like it
// does not exist (404).
export async function findOwnedCategory(userId, id) {
  const category = await Category.findOne({ _id: id, userId }).select("type debtKind").lean();
  if (!category) throw categoryNotFound();
  return category;
}

// The same for what holds an income or an expense and nothing else (a recurring rule, a template, a bulk change): a debt
// payment needs its debt, and savings are set aside for a goal.
export async function findUsualCategory(userId, id) {
  const category = await findOwnedCategory(userId, id);
  if (category.type !== "income" && category.type !== "expense") throw categoryNotAllowed();
  return category;
}

export async function listCategories(userId, { type }) {
  const filter = { userId, type: type ?? { $in: LISTED_TYPES } };
  return Category.find(filter).sort({ type: 1, name: 1 }).collation(NAME_COLLATION);
}

// Filtering by userId as well means another user's category looks like it does not exist (404).
// The hidden savings category is not found either.
export async function getCategory(userId, id) {
  const category = await Category.findOne({ _id: id, userId, type: { $in: LISTED_TYPES } });
  if (!category) throw categoryNotFound();
  return category;
}

export async function updateCategory(userId, id, changes) {
  const category = await getCategory(userId, id);

  if (changes.name !== undefined) {
    // Another category (not this one) with the same name and type
    const duplicate = await Category.findOne({
      userId,
      type: category.type,
      name: changes.name,
      _id: { $ne: category._id },
    }).collation(NAME_COLLATION);
    if (duplicate) throw httpError(409, "Category already exists", "CATEGORY_EXISTS");
  }

  category.set(changes);
  return category.save();
}

export async function deleteCategory(userId, id) {
  const category = await getCategory(userId, id);
  // The debt rules need Đi vay, Trả nợ, Cho vay and Thu nợ: they can be renamed, never deleted
  if (category.system) throw httpError(409, "This category is needed by the app and cannot be deleted", "CATEGORY_LOCKED");
  const inUse = await Transaction.exists({ userId, categoryId: category._id });
  if (inUse) throw httpError(409, "Category still has transactions", "CATEGORY_IN_USE");
  const hasRule = await RecurringRule.exists({ userId, categoryId: category._id });
  if (hasRule) throw httpError(409, "Category still has recurring rules", "CATEGORY_HAS_RULES");

  // A budget or a template means nothing without its category, so they go too
  await Budget.deleteMany({ userId, categoryId: category._id });
  await TransactionTemplate.deleteMany({ userId, categoryId: category._id });
  await category.deleteOne();
  return { _id: category._id };
}

// debtKind is set for a debt category only (the request validation checks it)
export async function createCategory(userId, { name, type, color, icon, debtKind }) {
  // Friendly message first; the unique index is the safety net if two requests race
  const existing = await Category.findOne({ userId, type, name }).collation(NAME_COLLATION);
  if (existing) throw httpError(409, "Category already exists", "CATEGORY_EXISTS");

  return Category.create({ userId, name, type, color, icon: icon ?? null, debtKind: debtKind ?? null });
}
