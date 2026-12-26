import { httpError } from "../utils/httpError.js";
import { OPENING_KINDS } from "../utils/debtKinds.js";
import { checkAmount, checkDay, checkId, checkIsoDate, checkName, checkNote, validIdParam } from "../utils/validation.js";

const PERSON_MAX = 60;
const STATUSES = ["open", "settled"];

// Each helper checks one field and returns the cleaned value, or throws a 400.
function checkKind(value) {
  if (!OPENING_KINDS.includes(value)) throw httpError(400, "Kind must be borrow or lend", "DEBT_KIND_INVALID");
  return value;
}

// No due date (left out, null or an empty form field) means the debt has none
function checkDueDate(value) {
  if (value === undefined || value === null || value === "") return null;
  return checkDay(value, "Due date");
}

// The fields both routes share. On success they replace req.body, cleaned; userId is never read from the body.
function readFields(body, fields) {
  if (body.walletId !== undefined) fields.walletId = checkId(body.walletId, "Wallet id is invalid");
  if (body.categoryId !== undefined) fields.categoryId = checkId(body.categoryId, "Category id is invalid");
  if (body.date !== undefined) fields.date = checkIsoDate(body.date);
  if (body.note !== undefined) fields.note = checkNote(body.note);
  return fields;
}

// kind, person and amount are required. Without walletId the money goes through the default wallet, without date it is
// now, without categoryId the debt gets the system category of its kind (Đi vay or Cho vay).
export function validateCreateDebt(req, res, next) {
  const body = req.body ?? {};
  req.body = readFields(body, {
    kind: checkKind(body.kind),
    person: checkName(body.person, PERSON_MAX),
    amount: checkAmount(body.amount),
    dueDate: checkDueDate(body.dueDate),
  });
  next();
}

// Any of the fields of a new debt but the kind, which is locked: the payments of a debt depend on it.
// dueDate null (or "") removes the due date.
export function validateUpdateDebt(req, res, next) {
  const body = req.body ?? {};
  if (body.kind !== undefined) throw httpError(400, "Type cannot be changed", "TYPE_LOCKED");

  const changes = {};
  if (body.person !== undefined) changes.person = checkName(body.person, PERSON_MAX);
  if (body.amount !== undefined) changes.amount = checkAmount(body.amount);
  if (body.dueDate !== undefined) changes.dueDate = checkDueDate(body.dueDate);
  readFields(body, changes);
  if (Object.keys(changes).length === 0) throw httpError(400, "Nothing to update");

  req.body = changes;
  next();
}

// ?status=open|settled and ?kind=borrow|lend, both optional. The cleaned values go to req.listQuery
// (Express 5 does not let us replace req.query).
export function validateListDebts(req, res, next) {
  const { status, kind } = req.query;
  const listQuery = {};
  if (status !== undefined) {
    if (!STATUSES.includes(status)) throw httpError(400, "Status must be open or settled", "STATUS_INVALID");
    listQuery.status = status;
  }
  if (kind !== undefined) listQuery.kind = checkKind(kind);

  req.listQuery = listQuery;
  next();
}

export const validateDebtId = validIdParam("id", "Debt not found", "DEBT_NOT_FOUND");
