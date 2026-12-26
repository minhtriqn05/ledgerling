// Basic checks for the forms. The server checks everything again.
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Money is whole VND. The amount boxes hold 12 digits, so this is the biggest amount (the API has the same limit).
export const MAX_AMOUNT = 999_999_999_999;

// true for an amount the API accepts: a whole number from 1 to MAX_AMOUNT
export function isWholeAmount(value) {
  return Number.isInteger(value) && value >= 1 && value <= MAX_AMOUNT;
}

export function isValidEmail(value) {
  return EMAIL_REGEX.test(value.trim());
}

// A new password has at least this many characters (the API has the same limit)
export const MIN_PASSWORD = 8;

function newPasswordProblem(next, current) {
  if (next.length < MIN_PASSWORD) return 'settings.password.tooShort';
  if (next.length > 72) return 'errors.PASSWORD_TOO_LONG';
  return next === current ? 'errors.PASSWORD_UNCHANGED' : '';
}

// Basic checks for the "Change password" form: the translation key of the problem of each field, '' when it is right.
// The server checks again (and also refuses a wrong current password).
export function passwordChangeProblems({ current, next, confirm }) {
  return {
    current: current ? '' : 'settings.password.enterCurrent',
    next: newPasswordProblem(next, current),
    confirm: next === confirm ? '' : 'settings.password.mismatch',
  };
}

// The word the person types to unlock "Delete my account"
export const DELETE_WORD = 'DELETE';
