import { z } from "zod";
import { say } from "./errors.ts";
import { MONTH_REGEX, isAppDay } from "./time/month.ts";

// The fields that several requests share. Each one checks a value, cleans it (spaces around a text) and carries what the API
// answers when it is wrong. The types and the documentation of the API come from them too.

// Money is whole VND. The amount boxes of the client hold 12 digits, so this is the biggest amount it can send. Whole
// numbers this size add up exactly (far below Number.MAX_SAFE_INTEGER), so totals never have rounding errors.
export const MAX_AMOUNT = 999_999_999_999;

const ABOVE_ZERO = say("AMOUNT_INVALID", "Amount must be greater than 0");
const WHOLE = say("AMOUNT_INVALID", "Amount must be a whole number of VND");
const AT_MOST = say("AMOUNT_INVALID", "Amount must be at most 999,999,999,999");

// A JSON number of whole VND, from 1 to MAX_AMOUNT (a string like "45000" is refused)
export const amount = z
  .number(ABOVE_ZERO)
  .positive(ABOVE_ZERO)
  .int({ error: ({ code }) => (code === "too_big" ? AT_MOST : WHOLE) })
  .max(MAX_AMOUNT, AT_MOST)
  .meta({ example: 45000 });

// Whole VND in a range, with one message for everything that is wrong
export const wholeAmount = (from: number, problem: string) =>
  z.number(problem).int(problem).min(from, problem).max(MAX_AMOUNT, problem);

export const name = (max: number) =>
  z
    .string(say("NAME_REQUIRED", "Name is required"))
    .trim()
    .min(1, say("NAME_REQUIRED", "Name is required"))
    .max(max, say("NAME_TOO_LONG", `Name must be at most ${max} characters`));

export const note = z
  .string(say("VALIDATION_ERROR", "Note must be a string"))
  .trim()
  .max(200, say("NOTE_TOO_LONG", "Note must be at most 200 characters"))
  .meta({ example: "Lunch" });

const COLOR = say("COLOR_INVALID", "Color must be a hex code like #FF7043");
export const color = z
  .string(COLOR)
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, COLOR)
  .meta({ example: "#4A9FE3" });

// An id inside a body or a query. (An id in the address that cannot exist answers 404, see core/http/params.ts.)
export const id = (what: string) => {
  const problem = say("VALIDATION_ERROR", `${what} id is invalid`);
  return z.string(problem).trim().regex(/^[0-9a-fA-F]{24}$/, problem);
};

// An ISO 4217 code like VND or USD
const CURRENCY = say("CURRENCY_INVALID", "Currency must be a 3-letter ISO code");
export const currency = z.string(CURRENCY).trim().toUpperCase().regex(/^[A-Z]{3}$/, CURRENCY).meta({ example: "VND" });

export const month = (label = "Month") => {
  const problem = say("MONTH_INVALID", `${label} must be in YYYY-MM format`);
  return z.string(problem).trim().regex(MONTH_REGEX, problem).meta({ example: "2026-10" });
};

// A calendar day "YYYY-MM-DD" that exists ("2026-02-30" does not)
export const day = (label: string) => {
  const problem = say("DATE_INVALID", `${label} must be a date in YYYY-MM-DD format`);
  return z.string(problem).refine(isAppDay, problem).meta({ format: "date" });
};

// A day that may be empty: null and "" (an empty box of a form) both mean that there is none
export const dayOrNone = (label: string) =>
  z
    .union([day(label), z.literal(""), z.null()], say("DATE_INVALID", `${label} must be a date in YYYY-MM-DD format`))
    .transform((value) => value || null);

// A moment in ISO 8601, like 2026-10-27T12:30:00+07:00. Its day must exist: new Date() would quietly turn
// "2026-02-30T10:00:00Z" into March 2nd, and it accepts things like "1".
const MOMENT = say("DATE_INVALID", "Date is invalid, use ISO 8601 like 2026-10-27T12:30:00+07:00");
export const moment = z
  .string(MOMENT)
  .refine((value) => isAppDay(value.slice(0, 10)) && !Number.isNaN(Date.parse(value)), MOMENT)
  .meta({ format: "date-time", example: "2026-10-27T12:30:00+07:00" })
  .transform((value) => new Date(value));

const TAG = say("TAG_INVALID", "Each tag must be 1-20 letters, digits or hyphens");
export const tag = z.string(TAG).trim().toLowerCase().regex(/^[a-z0-9-]{1,20}$/, TAG).meta({ example: "work" });

// Trimmed, in lower case, each one once. [] clears the tags of a transaction.
const MAX_TAGS = 5;
export const tags = z
  .array(tag, say("VALIDATION_ERROR", "Tags must be an array"))
  .transform((list) => [...new Set(list)])
  .refine((list) => list.length <= MAX_TAGS, say("TOO_MANY_TAGS", `A transaction can have at most ${MAX_TAGS} tags`));

// One of a few words
export const oneOf = <const Words extends readonly [string, ...string[]]>(words: Words, problem: string) => z.enum(words, problem);

// Something that can be chosen once and never changed: a request that sends it is refused
export const locked = (problem: string) => z.never(problem).optional();

// Which version of the document the change was made on (core/db/version.ts)
export const seenVersion = z
  .number(say("VALIDATION_ERROR", "Version must be a whole number"))
  .int(say("VALIDATION_ERROR", "Version must be a whole number"))
  .min(0, say("VALIDATION_ERROR", "Version must be a whole number"))
  .meta({ description: "The version you changed. An older one than the saved one answers 409 VERSION_CONFLICT with the newest data.", example: 0 })
  .optional();

// The body of a PATCH: every field may be left out, but not all of them
export const changes = <Shape extends z.ZodRawShape>(shape: Shape) =>
  z
    .object({ ...shape, version: seenVersion })
    .refine((body) => Object.keys(body).some((name) => name !== "version"), say("VALIDATION_ERROR", "Nothing to update"));

// ----- Query strings: every value is a text, or a list when the same name is sent twice, which is refused -----

const wholeNumber = (label: string, max: number, tooBig: string) => {
  const problem = say("VALIDATION_ERROR", label);
  return z
    .string(problem)
    .regex(/^\d+$/, problem)
    .transform(Number)
    .refine((value) => value >= 1, problem)
    .refine((value) => value <= max, say("VALIDATION_ERROR", tooBig));
};

// A page number bigger than this would only skip past every document there is
const MAX_PAGE = 100_000;
const page = wholeNumber("Page must be a whole number from 1", MAX_PAGE, `Page must be at most ${MAX_PAGE}`)
  .optional()
  .transform((value) => value ?? 1)
  .meta({ example: "1" });

const limit = (usual: number, max: number) => {
  const problem = `Limit must be a whole number from 1 to ${max}`;
  return wholeNumber(problem, max, problem)
    .optional()
    .transform((value) => value ?? usual)
    .meta({ description: `At most ${max}. Left out: ${usual}.`, example: String(usual) });
};

const WRONG_PLACE = say("VALIDATION_ERROR", "After must be the next of an earlier answer, in the same sort");
const after = z
  .string(WRONG_PLACE)
  .max(300, WRONG_PLACE)
  .optional()
  .meta({
    description:
      "For a long list, instead of page: every answer says where the next one starts. Empty for the first page, then meta.next of the answer before. There is no count then, and nothing is shown twice or left out when something is added meanwhile.",
    example: "",
  });

// How a list is cut into pages (core/db/paging.ts)
export const paging = (usual: number, max: number) => ({ page, limit: limit(usual, max), after });
