import { httpError } from "../utils/httpError.js";
import { MONTH_REGEX } from "../utils/month.js";
import {
  OBJECT_ID_REGEX,
  checkAmount,
  checkDay,
  checkId,
  checkIsoDate,
  checkNote,
  isAppDay,
  isObjectId,
  readLimit,
  readPage,
  text,
  validIdParam,
} from "../utils/validation.js";

// A CSV row is income or expense; the list can also show only the debt transactions
const TYPES = ["income", "expense"];
const LIST_TYPES = ["income", "expense", "debt"];
const CURRENCY_REGEX = /^[A-Z]{3}$/;

// Each helper checks one field and returns the cleaned value, or throws a 400.
const checkCategoryId = (value) => checkId(value, "Category id is invalid");
const checkWalletId = (value) => checkId(value, "Wallet id is invalid");
const checkDebtId = (value) => checkId(value, "Debt id is invalid");

function checkCurrency(value) {
  const currency = text(value).trim().toUpperCase();
  if (!CURRENCY_REGEX.test(currency)) throw httpError(400, "Currency must be a 3-letter ISO code", "CURRENCY_INVALID");
  return currency;
}

// ----- Tags -----
const TAG_REGEX = /^[a-z0-9-]{1,20}$/;
const MAX_TAGS = 5;
const TAG_MESSAGE = "Each tag must be 1-20 letters, digits or hyphens";
const TAG_CODE = "TAG_INVALID";

// One tag, lower-cased. Used for ?tag= and for every item of a tags array.
function checkTag(value) {
  const tag = text(value).trim().toLowerCase();
  if (!TAG_REGEX.test(tag)) throw httpError(400, TAG_MESSAGE, TAG_CODE);
  return tag;
}

// An array of tags: trimmed, lower-cased, duplicates removed. [] clears the tags of a transaction.
function checkTags(value) {
  if (!Array.isArray(value)) throw httpError(400, "Tags must be an array");
  const tags = [...new Set(value.map(checkTag))];
  if (tags.length > MAX_TAGS) throw httpError(400, `A transaction can have at most ${MAX_TAGS} tags`, "TOO_MANY_TAGS");
  return tags;
}

// On success, req.body is replaced by only the fields we expect, cleaned.
// userId, type, debtKind and goalId are never read from the body: userId comes from the token, type and debtKind from the
// category, and only the savings routes make savings lines. debtId names the debt a Trả nợ / Thu nợ payment pays back.
export function validateCreateTransaction(req, res, next) {
  const body = req.body ?? {};

  const data = {
    categoryId: checkCategoryId(body.categoryId),
    amount: checkAmount(body.amount),
  };
  // Optional fields: when left out, the service uses the default wallet and the model defaults apply (VND, empty note, now)
  if (body.walletId !== undefined) data.walletId = checkWalletId(body.walletId);
  if (body.debtId !== undefined) data.debtId = checkDebtId(body.debtId);
  if (body.currency !== undefined) data.currency = checkCurrency(body.currency);
  if (body.note !== undefined) data.note = checkNote(body.note);
  if (body.date !== undefined) data.date = checkIsoDate(body.date);
  if (body.tags !== undefined) data.tags = checkTags(body.tags);

  req.body = data;
  next();
}

export function validateUpdateTransaction(req, res, next) {
  const body = req.body ?? {};
  const changes = {};

  if (body.categoryId !== undefined) changes.categoryId = checkCategoryId(body.categoryId);
  if (body.walletId !== undefined) changes.walletId = checkWalletId(body.walletId);
  if (body.debtId !== undefined) changes.debtId = checkDebtId(body.debtId);
  if (body.amount !== undefined) changes.amount = checkAmount(body.amount);
  if (body.currency !== undefined) changes.currency = checkCurrency(body.currency);
  if (body.note !== undefined) changes.note = checkNote(body.note);
  if (body.date !== undefined) changes.date = checkIsoDate(body.date);
  if (body.tags !== undefined) changes.tags = checkTags(body.tags);

  if (Object.keys(changes).length === 0) throw httpError(400, "Nothing to update");

  req.body = changes;
  next();
}

export const validateTransactionId = validIdParam("id", "Transaction not found", "TRANSACTION_NOT_FOUND");

// ----- GET /transactions query -----
// A query value is a string, or an array when the same key is sent twice (?q=a&q=b), which we refuse.

const SORTS = ["date", "-date", "amount", "-amount"];
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

function checkSearch(value) {
  if (typeof value !== "string") throw httpError(400, "Search must be a string");
  const q = value.trim();
  if (q.length > 100) throw httpError(400, "Search must be at most 100 characters");
  return q;
}

// Checks the filters that GET /transactions and GET /transactions/export share (everything but page and limit)
// and returns them cleaned, with the sort default.
function readFilters(query) {
  const { month, from, to, type, categoryId, walletId, q, sort, tag } = query;

  if (month !== undefined && (from !== undefined || to !== undefined)) {
    throw httpError(400, "Use either month or from/to, not both");
  }
  if (month !== undefined && (typeof month !== "string" || !MONTH_REGEX.test(month))) {
    throw httpError(400, "Month must be in YYYY-MM format", "MONTH_INVALID");
  }
  if (type !== undefined && !LIST_TYPES.includes(type)) {
    throw httpError(400, "Type must be income, expense or debt", "TYPE_INVALID");
  }
  if (categoryId !== undefined && !isObjectId(categoryId)) throw httpError(400, "Category id is invalid");
  if (walletId !== undefined && !isObjectId(walletId)) throw httpError(400, "Wallet id is invalid");
  if (sort !== undefined && !SORTS.includes(sort)) {
    throw httpError(400, `Sort must be one of ${SORTS.join(", ")}`);
  }

  const listQuery = { sort: sort ?? "-date" };
  if (month !== undefined) listQuery.month = month;
  if (from !== undefined) listQuery.from = checkDay(from, "From");
  if (to !== undefined) listQuery.to = checkDay(to, "To");
  // Same format, so comparing the strings compares the days
  if (listQuery.from && listQuery.to && listQuery.from > listQuery.to) {
    throw httpError(400, "From must be before or equal to to");
  }
  if (type !== undefined) listQuery.type = type;
  if (categoryId !== undefined) listQuery.categoryId = categoryId;
  if (walletId !== undefined) listQuery.walletId = walletId;
  if (tag !== undefined) listQuery.tag = checkTag(tag);
  // An empty search (?q= or only spaces) is ignored
  if (q !== undefined) {
    const search = checkSearch(q);
    if (search) listQuery.q = search;
  }

  return listQuery;
}

// Every filter is optional. On success the cleaned values, with their defaults, are put in req.listQuery
// (Express 5 does not let us replace req.query).
export function validateListTransactions(req, res, next) {
  const listQuery = readFilters(req.query);
  listQuery.page = readPage(req.query.page);
  listQuery.limit = readLimit(req.query.limit, DEFAULT_LIMIT, MAX_LIMIT);

  req.listQuery = listQuery;
  next();
}

// The export takes the same filters, but page and limit are ignored (even if they are invalid): it is not paged.
export function validateExportTransactions(req, res, next) {
  req.listQuery = readFilters(req.query);
  next();
}

// ----- POST /transactions/import -----

export const MAX_IMPORT_ROWS = 500;
// The date format of the export ("2026-10-27 12:30", Vietnam time) or just a day
const IMPORT_DATE_REGEX = /^(\d{4}-\d{2}-\d{2})(?: (\d{2}):(\d{2})(?::(\d{2}))?)?$/;

// An empty CSV cell arrives as "" (or null): it counts as a missing value, so the default applies
function isBlank(value) {
  return value === undefined || value === null || value === "";
}

function checkImportDate(value) {
  const trimmed = typeof value === "string" ? value.trim() : value;
  const match = typeof trimmed === "string" ? IMPORT_DATE_REGEX.exec(trimmed) : null;
  // Not the export format: it must be a full ISO 8601 date, like when creating one
  if (!match) return checkIsoDate(trimmed);

  const [, day, hour = "00", minute = "00", second = "00"] = match;
  if (!isAppDay(day) || Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59) {
    throw httpError(400, "Date is invalid, use YYYY-MM-DD HH:mm or ISO 8601", "DATE_INVALID");
  }
  return new Date(`${day}T${hour}:${minute}:${second}+07:00`);
}

// Checks one row of the CSV like a new transaction is checked. The category is given by its name and type
// (the service looks it up); the result is the cleaned row, or a 400 error that names the first problem.
function cleanImportRow(raw) {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    throw httpError(400, "Row must be an object");
  }

  const type = text(raw.type).trim().toLowerCase();
  if (!TYPES.includes(type)) throw httpError(400, "Type must be income or expense", "IMPORT_TYPE_INVALID");
  const categoryName = text(raw.category).trim();
  if (!categoryName) throw httpError(400, "Category is required", "CATEGORY_REQUIRED");

  const row = { type, categoryName, amount: checkAmount(raw.amount) };
  if (!isBlank(raw.date)) row.date = checkImportDate(raw.date);
  if (!isBlank(raw.currency)) row.currency = checkCurrency(raw.currency);
  if (!isBlank(raw.note)) row.note = checkNote(raw.note);
  if (!isBlank(raw.tags)) row.tags = checkTags(raw.tags);
  return row;
}

// The body is { rows: [...] }, 1 to 500 rows. A bad row does not fail the request: it is listed in
// req.importErrors (row = its position, 1 is the first row) and the good rows are in req.importRows.
export function validateImportTransactions(req, res, next) {
  const rows = req.body?.rows;
  if (!Array.isArray(rows) || rows.length === 0) throw httpError(400, "Rows must be a non-empty array");
  if (rows.length > MAX_IMPORT_ROWS) {
    throw httpError(400, `You can import at most ${MAX_IMPORT_ROWS} rows at a time`, "IMPORT_TOO_MANY_ROWS");
  }

  req.importRows = [];
  req.importErrors = [];
  rows.forEach((raw, index) => {
    const row = index + 1;
    try {
      req.importRows.push({ row, ...cleanImportRow(raw) });
    } catch (err) {
      if (!err.status) throw err; // a bug, not a bad row
      req.importErrors.push({ row, message: err.message, code: err.code });
    }
  });
  next();
}

// ----- POST /transactions/bulk-delete and PATCH /transactions/bulk-category -----

export const MAX_BULK_IDS = 200;

// The body has `ids`: an array of 1 to 200 transaction ids. Duplicates are removed (in lower case: an ObjectId is
// the same in either case). A malformed id is a 400 here (unlike /transactions/:id, where it is a 404): it is part of
// the body, not the address.
function checkIds(value) {
  if (!Array.isArray(value) || value.length === 0) throw httpError(400, "Ids must be a non-empty array");
  if (value.length > MAX_BULK_IDS) throw httpError(400, `You can change at most ${MAX_BULK_IDS} transactions at a time`);
  const ids = value.map((id) => text(id).trim().toLowerCase());
  if (!ids.every((id) => OBJECT_ID_REGEX.test(id))) throw httpError(400, "Every id must be a valid transaction id");
  return [...new Set(ids)];
}

export function validateBulkDelete(req, res, next) {
  req.body = { ids: checkIds(req.body?.ids) };
  next();
}

export function validateBulkCategory(req, res, next) {
  const body = req.body ?? {};
  // ids first, so "too many ids" is reported before anything about the category
  req.body = { ids: checkIds(body.ids), categoryId: checkCategoryId(body.categoryId) };
  next();
}
