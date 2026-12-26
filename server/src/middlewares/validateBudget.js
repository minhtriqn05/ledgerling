import { httpError } from "../utils/httpError.js";
import { checkAmount, checkId, checkMonth, text, validIdParam } from "../utils/validation.js";

// Each helper checks one field and returns the cleaned value, or throws a 400.
const checkCategoryId = (value) => checkId(value, "Category id is invalid");
const readMonth = (value, label) => checkMonth(text(value).trim(), label);

// On success, req.body is replaced by only the fields we expect, cleaned.
// userId is never read from the body: the controller uses the user from the token.
export function validateCreateBudget(req, res, next) {
  const body = req.body ?? {};

  req.body = {
    categoryId: checkCategoryId(body.categoryId),
    month: readMonth(body.month),
    amount: checkAmount(body.amount),
  };
  next();
}

export function validateCopyBudgets(req, res, next) {
  const body = req.body ?? {};

  const fromMonth = readMonth(body.fromMonth, "From month");
  const toMonth = readMonth(body.toMonth, "To month");
  if (fromMonth === toMonth) throw httpError(400, "From month and to month must be different");

  req.body = { fromMonth, toMonth };
  next();
}

// Only the amount can change. A budget for another category or month is a new budget.
export function validateUpdateBudget(req, res, next) {
  const body = req.body ?? {};

  if (body.categoryId !== undefined || body.month !== undefined) {
    throw httpError(400, "Only the amount can be changed");
  }
  if (body.amount === undefined) throw httpError(400, "Nothing to update");

  req.body = { amount: checkAmount(body.amount) };
  next();
}

export const validateBudgetId = validIdParam("id", "Budget not found", "BUDGET_NOT_FOUND");

// The optional ?month= filter. Only checked when it is present.
export function validateListBudgets(req, res, next) {
  if (req.query.month !== undefined) checkMonth(req.query.month);
  next();
}
