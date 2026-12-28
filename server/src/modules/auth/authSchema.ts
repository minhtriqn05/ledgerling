import { z } from "zod";
import { say } from "../../core/errors.ts";
import { TOO_LONG, User, anyPassword, language, userName } from "../users/userSchema.ts";

const WRONG_EMAIL = say("EMAIL_INVALID", "Email is invalid");
// The longest address an email can have (RFC 5321)
const MAX_EMAIL_LENGTH = 254;
const email = z
  .string(WRONG_EMAIL)
  .trim()
  .toLowerCase()
  .max(MAX_EMAIL_LENGTH, WRONG_EMAIL)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, WRONG_EMAIL)
  .meta({ example: "tri@example.com" });

// For a new account only: the older ones may have a password of 6 or 7 characters
const MIN_PASSWORD_LENGTH = 8;
const TOO_SHORT = say("PASSWORD_TOO_SHORT", `Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
// Never trimmed: spaces may be part of a password. bcrypt only uses the first 72 bytes.
const password = z.string(TOO_SHORT).min(MIN_PASSWORD_LENGTH, TOO_SHORT).max(72, TOO_LONG).meta({ example: "secret123" });
export const newAccount = z.object({
  name: userName,
  email,
  password,
  language: language.optional().meta({
    description: "The language the default categories are named in (vi gives Ăn uống, Lương, Cho vay...). Left out: the X-Language header that the app sends, else English.",
    example: "vi",
  }),
});
export type NewAccount = z.output<typeof newAccount>;

export const credentials = z.object({ email, password: anyPassword });

const NO_CODE = say("RECOVERY_FAILED", "The email or the recovery code is wrong");
export const codeAndPassword = z.object({
  email,
  code: z.string(NO_CODE).max(100, NO_CODE).meta({ description: "With or without dashes, in capitals or not", example: "7KQM-X2RT-9BHW-C4NE" }),
  newPassword: password,
});

const NO_LINK = say("RESET_LINK_INVALID", "This link has expired or was already used");
export const linkAndPassword = z.object({
  token: z.string(NO_LINK).min(1, NO_LINK).max(200, NO_LINK).meta({ description: "What stands behind the # of the link", example: "Vq3k..." }),
  newPassword: password,
});

export const Session = z.strictObject({ token: z.string().meta({ example: "eyJhbGciOiJIUzI1NiIs..." }), user: User }).meta({ id: "Session" });

// The answers after which somebody has a code they have not seen before
export const FirstSession = Session.extend({
  recoveryCode: z.string().meta({ description: "Opens the account when its password is forgotten. Only this answer shows it.", example: "7KQM-X2RT-9BHW-C4NE" }),
}).meta({ id: "FirstSession" });

const unreadNotifications = z.number().int().meta({ description: "For the bell: the app shows it together with who is signed in", example: 2 });
export const sessionMeta = z.strictObject({ unreadNotifications });
export const signInMeta = z.strictObject({
  unreadNotifications,
  hasTransactions: z.boolean().meta({
    description: "false for an account without a single transaction: its dashboard looks different, and the app knows that before its numbers are there",
    example: true,
  }),
});
