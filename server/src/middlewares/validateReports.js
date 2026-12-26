import { httpError } from "../utils/httpError.js";
import { MAX_YEAR, MIN_YEAR, checkCurrency, checkMonth } from "../utils/validation.js";

const YEAR_REGEX = /^\d{4}$/;

// The optional ?month= and ?currency= of the dashboard numbers (/stats), the monthly report and the insights
export function validateMonthQuery(req, res, next) {
  const { month, currency } = req.query;
  if (month !== undefined) checkMonth(month);
  if (currency !== undefined) checkCurrency(currency);
  next();
}

// The optional ?year= and ?currency= of GET /reports/yearly
export function validateYearQuery(req, res, next) {
  const { year, currency } = req.query;
  if (year !== undefined && (typeof year !== "string" || !YEAR_REGEX.test(year) || year < MIN_YEAR || year > MAX_YEAR)) {
    throw httpError(400, `Year must be a 4-digit year from ${MIN_YEAR} to ${MAX_YEAR}`);
  }
  if (currency !== undefined) checkCurrency(currency);
  next();
}
