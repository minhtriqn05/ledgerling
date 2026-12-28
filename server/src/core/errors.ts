// Every error the API answers with: a stable code and its HTTP status. The client translates the code, so a code never
// changes its meaning; the message is English text for people reading the API.
export const ERRORS = {
  VALIDATION_ERROR: 400,
  INVALID_JSON: 400,
  INVALID_INPUT: 400,
  IDEMPOTENCY_KEY_INVALID: 400,
  NAME_REQUIRED: 400,
  NAME_TOO_LONG: 400,
  EMAIL_INVALID: 400,
  PASSWORD_REQUIRED: 400,
  PASSWORD_TOO_SHORT: 400,
  PASSWORD_TOO_LONG: 400,
  CURRENT_PASSWORD_REQUIRED: 400,
  NEW_PASSWORD_TOO_SHORT: 400,
  PASSWORD_UNCHANGED: 400,
  WRONG_PASSWORD: 400,
  TYPE_INVALID: 400,
  TYPE_LOCKED: 400,
  COLOR_INVALID: 400,
  ICON_INVALID: 400,
  CATEGORY_REQUIRED: 400,
  AMOUNT_INVALID: 400,
  CURRENCY_INVALID: 400,
  NOTE_TOO_LONG: 400,
  DATE_INVALID: 400,
  TAG_INVALID: 400,
  TOO_MANY_TAGS: 400,
  MONTH_INVALID: 400,
  BUDGET_EXPENSE_ONLY: 400,
  END_BEFORE_START: 400,
  SCENE_INVALID: 400,
  TARGET_INVALID: 400,
  DEADLINE_IN_PAST: 400,
  WITHDRAW_TOO_MUCH: 400,
  DEPOSIT_IN_USE: 400,
  IMPORT_TOO_MANY_ROWS: 400,
  IMPORT_TYPE_INVALID: 400,
  STATUS_INVALID: 400,
  INVALID_AVATAR: 400,
  INVALID_AVATAR_IMAGE: 400,
  WALLET_TYPE_INVALID: 400,
  WALLET_BALANCE_INVALID: 400,
  TRANSFER_SAME_WALLET: 400,
  CATEGORY_NOT_ALLOWED: 400,
  DEBT_KIND_INVALID: 400,
  DEBT_REQUIRED: 400,
  DEBT_KIND_MISMATCH: 400,
  PAYMENT_TOO_MUCH: 400,
  PAYMENT_BEFORE_DEBT: 400,
  DEBT_BELOW_PAID: 400,
  DUE_BEFORE_DATE: 400,
  SAVING_TOO_MUCH: 400,
  RECOVERY_FAILED: 400,
  RESET_LINK_INVALID: 400,
  BACKUP_INVALID: 400,
  BACKUP_TOO_NEW: 400,
  PUSH_ADDRESS_INVALID: 400,
  TOKEN_MISSING: 401,
  TOKEN_INVALID: 401,
  INVALID_CREDENTIALS: 401,
  FORBIDDEN: 403,
  ACCOUNT_DISABLED: 403,
  CANNOT_DISABLE_SELF: 403,
  CANNOT_DISABLE_ADMIN: 403,
  CANNOT_CHANGE_SELF: 403,
  ADMIN_PROTECTED: 403,
  OWNER_ONLY: 403,
  REGISTRATION_CLOSED: 403,
  STORAGE_FULL: 403,
  DEMO_READ_ONLY: 403,
  ROUTE_NOT_FOUND: 404,
  USER_NOT_FOUND: 404,
  CATEGORY_NOT_FOUND: 404,
  TRANSACTION_NOT_FOUND: 404,
  BUDGET_NOT_FOUND: 404,
  RULE_NOT_FOUND: 404,
  GOAL_NOT_FOUND: 404,
  CONTRIBUTION_NOT_FOUND: 404,
  TEMPLATE_NOT_FOUND: 404,
  NOTIFICATION_NOT_FOUND: 404,
  DEVICE_NOT_FOUND: 404,
  WALLET_NOT_FOUND: 404,
  TRANSFER_NOT_FOUND: 404,
  DEBT_NOT_FOUND: 404,
  EMAIL_TAKEN: 409,
  CATEGORY_EXISTS: 409,
  CATEGORY_IN_USE: 409,
  CATEGORY_HAS_RULES: 409,
  CATEGORY_LOCKED: 409,
  BUDGET_EXISTS: 409,
  WALLET_EXISTS: 409,
  WALLET_ARCHIVED: 409,
  WALLET_IN_USE: 409,
  WALLET_DEFAULT_LOCKED: 409,
  DEBT_HAS_PAYMENTS: 409,
  TRANSACTION_LOCKED: 409,
  SAVINGS_IN_SELECTION: 409,
  LOCKED_IN_SELECTION: 409,
  DUPLICATE_VALUE: 409,
  VERSION_CONFLICT: 409,
  IDEMPOTENCY_KEY_REUSED: 409,
  PAYLOAD_TOO_LARGE: 413,
  BACKUP_TOO_BIG: 413,
  RATE_LIMITED: 429,
  ANNOUNCEMENT_LIMIT: 429,
  INTERNAL_ERROR: 500,
  DEMO_UNAVAILABLE: 503,
  DATABASE_UNAVAILABLE: 503,
} as const;

export type ErrorCode = keyof typeof ERRORS;

// Services throw it; the error handler sends it as { success: false, message, code }. data: what the client needs to go
// on, like the newest version of something that was changed in the meantime.
export class ApiError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly data: unknown;

  constructor(code: ErrorCode, message: string, data?: unknown) {
    super(message);
    this.code = code;
    this.status = ERRORS[code];
    this.data = data;
  }
}

export const fail = (code: ErrorCode, message: string, data?: unknown) => new ApiError(code, message, data);

// What a schema says about a wrong value. A zod message is one string, so the code travels in front of it and
// readProblem takes the two apart.
export const say = (code: ErrorCode, message: string) => `${code}|${message}`;

export function readProblem(text: string): ApiError {
  const [code = '', ...message] = text.split('|');
  return code in ERRORS ? fail(code as ErrorCode, message.join('|')) : fail('VALIDATION_ERROR', text);
}
