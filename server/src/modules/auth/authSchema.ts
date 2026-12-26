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
export const newAccount = z.object({
  name: userName,
  email,
  // Never trimmed: spaces may be part of a password. bcrypt only uses the first 72 bytes.
  password: z.string(TOO_SHORT).min(MIN_PASSWORD_LENGTH, TOO_SHORT).max(72, TOO_LONG).meta({ example: "secret123" }),
  language: language.optional().meta({
    description: "The language the default categories are named in (vi gives Ăn uống, Lương, Cho vay...). Left out: the X-Language header that the app sends, else English.",
    example: "vi",
  }),
});
export type NewAccount = z.output<typeof newAccount>;

export const credentials = z.object({ email, password: anyPassword });

export const Session = z.strictObject({ token: z.string().meta({ example: "eyJhbGciOiJIUzI1NiIs..." }), user: User }).meta({ id: "Session" });

const unreadNotifications = z.number().int().meta({ description: "For the bell: the app shows it together with who is signed in", example: 2 });
export const sessionMeta = z.strictObject({ unreadNotifications });
export const signInMeta = z.strictObject({
  unreadNotifications,
  hasTransactions: z.boolean().meta({
    description: "false for an account without a single transaction: its dashboard looks different, and the app knows that before its numbers are there",
    example: true,
  }),
});
