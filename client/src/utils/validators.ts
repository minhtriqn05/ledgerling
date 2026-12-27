// Basic checks for the forms. The server checks everything again.
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Money is whole VND. The amount boxes hold 12 digits, so this is the biggest amount (the API has the same limit).
export const MAX_AMOUNT = 999_999_999_999;

// true for an amount the API accepts: a whole number from 1 to MAX_AMOUNT
export function isWholeAmount(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= MAX_AMOUNT;
}

export function isValidEmail(value: string) {
  return EMAIL_REGEX.test(value.trim());
}

// A new password has at least this many characters (the API has the same limit)
export const MIN_PASSWORD = 8;

// The word the person types to unlock "Delete my account"
export const DELETE_WORD = 'DELETE';
