import { httpError } from "../utils/httpError.js";
import { CATEGORY_ICON_NAMES } from "../utils/categoryIcons.js";
import { DEBT_KINDS } from "../utils/debtKinds.js";
import { checkColor, checkName, text, validIdParam } from "../utils/validation.js";

// The savings category is made by the app only, so "saving" is not one of the types a request can name
const TYPES = ["income", "expense", "debt"];
const TYPE_MESSAGE = "Type must be income, expense or debt";
const NAME_MAX = 30;

const ICON_MESSAGE = "Icon must be an icon name or a single emoji";
const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });

// The icon: a name from the icon set of the client, an older single emoji, or null / "" for "no icon".
// Returns the cleaned value (a name, an emoji or null).
// One emoji = exactly one visible character (a flag or "👨‍👩‍👧" is one too) that is a pictograph, so "ab" or "7" are refused.
function checkIcon(value) {
  if (value === null || value === "") return null;
  const icon = text(value).trim();
  if (CATEGORY_ICON_NAMES.includes(icon)) return icon;
  const isOneEmoji = [...graphemes.segment(icon)].length === 1 && /\p{Extended_Pictographic}/u.test(icon);
  if (!isOneEmoji || icon.length > 16) throw httpError(400, ICON_MESSAGE, "ICON_INVALID");
  return icon;
}

// On success, req.body is replaced by only the fields we expect, cleaned.
// userId and system are never read from the body: the controller uses the user from the token, and only the app makes
// system categories. A debt category says which of the four debt kinds it works as (debtKind, utils/debtKinds.js).
export function validateCreateCategory(req, res, next) {
  const body = req.body ?? {};
  const name = checkName(body.name, NAME_MAX);
  const type = text(body.type);
  if (!TYPES.includes(type)) throw httpError(400, TYPE_MESSAGE, "TYPE_INVALID");
  const color = checkColor(body.color);

  req.body = { name, type, color };
  if (type === "debt") {
    if (!DEBT_KINDS.includes(body.debtKind)) {
      throw httpError(400, `A debt category works as one of ${DEBT_KINDS.join(", ")}`, "DEBT_KIND_INVALID");
    }
    req.body.debtKind = body.debtKind;
  } else if (body.debtKind !== undefined && body.debtKind !== null) {
    throw httpError(400, "Only a debt category has a debt kind", "DEBT_KIND_INVALID");
  }
  if (body.icon !== undefined) req.body.icon = checkIcon(body.icon);
  next();
}

// Only name, color and icon can change. type and debtKind are copied into every transaction of the category, so they
// are locked.
export function validateUpdateCategory(req, res, next) {
  const body = req.body ?? {};
  const changes = {};

  if (body.type !== undefined || body.debtKind !== undefined) throw httpError(400, "Type cannot be changed", "TYPE_LOCKED");

  if (body.name !== undefined) changes.name = checkName(body.name, NAME_MAX);
  if (body.color !== undefined) changes.color = checkColor(body.color);
  if (body.icon !== undefined) changes.icon = checkIcon(body.icon);

  if (Object.keys(changes).length === 0) throw httpError(400, "Nothing to update");

  req.body = changes;
  next();
}

export const validateCategoryId = validIdParam("id", "Category not found", "CATEGORY_NOT_FOUND");

// The optional ?type= filter. Only checked when it is present.
export function validateListCategories(req, res, next) {
  const { type } = req.query;
  if (type !== undefined && !TYPES.includes(type)) {
    throw httpError(400, TYPE_MESSAGE, "TYPE_INVALID");
  }
  next();
}
