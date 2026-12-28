import { z } from "zod";
import { readProblem, say } from "../../core/errors.ts";
import { amount, changes, currency, day, id, moment, month, note, oneOf, paging, tag, tags } from "../../core/fields.ts";
import { document, paged } from "../../core/http/answers.ts";
import { withId } from "../../core/http/params.ts";
import { isAppDay } from "../../core/time/month.ts";
import { CategorySummary } from "../categories/categorySchema.ts";
import { DEBT_KINDS } from "../debts/debtKinds.ts";
import { DebtSummary } from "../debts/debtSummary.ts";
import { GoalSummary } from "../savings/goalSchema.ts";
import { WalletSummary } from "../wallets/walletSchema.ts";

export const transactionId = withId("TRANSACTION_NOT_FOUND", "Transaction not found");

// ----- One transaction -----
// userId, type, debtKind and goalId are never read from a request: userId comes from the token, type and debtKind from the
// category, and only the savings routes make savings lines.

const fields = {
  categoryId: id("Category").meta({ description: "Id of one of your categories (GET /categories)", example: "6720b1b2c3d4e5f601234568" }),
  amount: amount.meta({ description: "In whole VND, 1 to 999,999,999,999. A payment cannot be more than what is left of its debt.", example: 45000 }),
  walletId: id("Wallet").meta({ description: "Id of one of your wallets (GET /wallets), not an archived one", example: "6720f1b2c3d4e5f601234601" }),
  debtId: id("Debt").meta({
    description: "Only with a repay or collect category, and then required (DEBT_REQUIRED): the debt this payment pays back (GET /debts)",
    example: "6720f1b2c3d4e5f601234801",
  }),
  currency: currency.meta({ description: "ISO 4217 code. A debt payment is always VND." }),
  note: note.meta({ example: "Lunch" }),
  date: moment,
  tags: tags.meta({ description: "Up to 5 tags. Upper case becomes lower case, and a tag that is there twice counts once.", example: ["work", "team-lunch"] }),
};

const clientId = z
  .uuid(say("VALIDATION_ERROR", "clientId must be a UUID"))
  .toLowerCase()
  .meta({ example: "0b9f6b0e-5c0c-4a52-9f0e-3a1c5f1d7e21" });

// What is left out: the default wallet, VND, no note, now, no tags
export const newTransaction = z.object({
  ...fields,
  walletId: fields.walletId.optional(),
  debtId: fields.debtId.optional(),
  currency: fields.currency.optional(),
  note: fields.note.optional(),
  date: fields.date.optional(),
  tags: fields.tags.optional(),
  clientId: clientId.optional().meta({
    description: "A UUID made by the app. When a transaction with it is there already, nothing is saved and the answer is that one, however long ago it was.",
  }),
});
export type NewTransaction = z.output<typeof newTransaction>;

export const transactionChanges = changes({
  categoryId: fields.categoryId.optional(),
  walletId: fields.walletId.optional(),
  debtId: fields.debtId.optional().meta({ description: "Only on a debt payment: moves it to another debt of the same kind, if that one has enough left" }),
  amount: fields.amount.optional(),
  currency: fields.currency.optional(),
  note: fields.note.optional(),
  date: fields.date.optional(),
  tags: fields.tags.optional().meta({ description: "Replaces all the tags of the transaction. [] removes them." }),
});
export type TransactionChanges = Omit<z.output<typeof transactionChanges>, "version">;

export const Transaction = document({
  wallet: WalletSummary,
  category: CategorySummary,
  type: z.enum(["income", "expense", "debt"]).meta({ description: "Copied from the category. A debt transaction is in no income or expense total.", example: "expense" }),
  debtKind: z.enum(DEBT_KINDS).optional().meta({ description: "Only on a debt transaction, copied from its category", example: "repay" }),
  debt: DebtSummary.optional().meta({ description: "Only on a debt transaction: the debt it opens or pays back" }),
  goal: GoalSummary.optional().meta({
    description:
      "Only on a savings line, made by POST /goals/{id}/contributions: the goal it set money aside for (amount > 0) or took money back from (amount < 0). It cannot be edited here, only deleted.",
  }),
  amount: z.number().meta({ description: "Greater than 0; negative only on a savings line that takes money back", example: 45000 }),
  currency: z.string().meta({ example: "VND" }),
  note: z.string().meta({ example: "Lunch" }),
  tags: z.array(z.string()).meta({ example: ["work", "team-lunch"] }),
  recurringRuleId: z.string().optional().meta({ description: "Only on a transaction that a recurring rule made. It stays when the rule is deleted.", example: "6720e1b2c3d4e5f601234590" }),
  date: z.iso.datetime().meta({ example: "2026-10-27T05:30:00.000Z" }),
  clientId: z.string().optional().meta({ description: "Only when the app sent one", example: "0b9f6b0e-5c0c-4a52-9f0e-3a1c5f1d7e21" }),
}).meta({ id: "Transaction" });

// ----- The list and its CSV export -----

// The debt transactions can be shown alone too
const LIST_TYPES = ["income", "expense", "debt"] as const;
const KINDS = ["expense", "income", "saving", "debt"] as const;
const SORTS = ["date", "-date", "amount", "-amount"] as const;
const wrong = (message: string) => say("VALIDATION_ERROR", message);

const search = z
  .string(wrong("Search must be a string"))
  .trim()
  .max(100, wrong("Search must be at most 100 characters"))
  .meta({
    description: 'Search in the note, the tags, the amount and the names of the category and the wallet, whatever the case and the accents ("an" finds "ăn"). Empty: ignored.',
    example: "lunch",
  });

const filters = {
  month: month()
    .optional()
    .meta({ description: "A month in Vietnam time (UTC+7). Without month, from and to it is the current one. Not together with from or to." }),
  from: day("From").optional().meta({ description: "The first day, from 00:00 Vietnam time. Without to, the range has no end.", example: "2026-10-01" }),
  to: day("To").optional().meta({ description: "The last day, the whole of it. Without from, the range has no start.", example: "2026-10-31" }),
  type: oneOf(LIST_TYPES, say("TYPE_INVALID", "Type must be income, expense or debt"))
    .optional()
    .meta({ description: "The savings lines are expenses", example: "expense" }),
  kind: oneOf(KINDS, wrong(`Kind must be one of ${KINDS.join(", ")}`))
    .optional()
    .meta({ description: "Like type, but the savings lines are a kind of their own and no expenses", example: "saving" }),
  categoryId: id("Category").optional().meta({ description: "Only this category", example: "6720b1b2c3d4e5f601234568" }),
  walletId: id("Wallet")
    .optional()
    .meta({ description: "Only this wallet. The default wallet also has what was saved before wallets existed.", example: "6720f1b2c3d4e5f601234601" }),
  tag: tag.optional().meta({ description: "Only what has this tag", example: "work" }),
  q: search.optional(),
  sort: oneOf(SORTS, wrong(`Sort must be one of ${SORTS.join(", ")}`))
    .default("-date")
    .meta({ description: 'Oldest ("date"), newest, smallest or biggest first. Ties keep a fixed order, so pages never overlap.', example: "-amount" }),
};

// A month, or a range of days: not both, and the first day comes first. The days have the same format, so comparing the
// texts compares the days.
function onePeriod({ month, from, to }: { month?: string; from?: string; to?: string }, { addIssue }: z.RefinementCtx) {
  if (month && (from || to)) addIssue(wrong("Use either month or from/to, not both"));
  else if (from && to && from > to) addIssue(wrong("From must be before or equal to to"));
}

export const whichTransactions = z
  .object({
    ...filters,
    totals: z
      .string()
      .optional()
      .transform((value) => value === "true")
      .meta({ example: "true", description: '"true" adds meta.totals, the numbers of the whole month (GET /stats/summary) whatever the other filters are. Not with from or to.' }),
    days: z
      .string()
      .optional()
      .transform((value) => value === "true")
      .meta({ example: "true", description: '"true" adds meta.days, what came in minus what went out on each day of the page, and its expense.' }),
    ...paging(20, 100),
  })
  .superRefine(onePeriod)
  .refine(({ totals, from, to }) => !(totals && (from || to)), wrong("Totals are for a month, not for from/to"));

// The file has the whole list, so nothing about pages is looked at
export const whichToExport = z.object(filters).superRefine(onePeriod);
export type TransactionFilters = z.output<typeof whichToExport>;

export const MonthTotals = z
  .strictObject({
    month: z.string().meta({ example: "2026-10" }),
    totalIncome: z.number().int().meta({ example: 21500000 }),
    totalExpense: z.number().int().meta({ description: "actualExpense + savingExpense", example: 13600000 }),
    actualExpense: z.number().int().meta({ example: 11600000 }),
    savingExpense: z.number().int().meta({ example: 2000000 }),
    balance: z.number().int().meta({ description: "totalIncome - totalExpense", example: 7900000 }),
  })
  .meta({ id: "MonthTotals", description: "The numbers of a whole month in VND, the same as in GET /stats/summary" });

const DayNet = z.strictObject({
  day: z.string().meta({ example: "2026-10-27" }),
  net: z.number().int().meta({
    description:
      "Income - expenses + debts borrowed or collected - debts lent or repaid, VND only, of everything the filters find on that day, also what is on another page",
    example: -185000,
  }),
  spent: z.number().int().meta({ description: "The expenses of that day in VND, savings included", example: 185000 }),
});

export const listMeta = paged.extend({
  totals: MonthTotals.optional().meta({ description: "Only with totals=true" }),
  days: z.array(DayNet).optional().meta({ description: "Only with days=true: the days of this page, newest first" }),
});

// ----- The CSV import -----

// An empty cell of the file is a value that is missing
const cell = <Schema extends z.ZodType>(schema: Schema) => z.preprocess((value) => (value === null || value === "" ? undefined : value), schema.optional());

// The date as the export writes it, in Vietnam time, or only a day. Everything else has to be ISO 8601, like in any request.
const EXPORTED_DATE = /^(\d{4}-\d{2}-\d{2})(?: (\d{2}):(\d{2})(?::(\d{2}))?)?$/;
const cellDate = z
  .string(say("DATE_INVALID", "Date is invalid, use ISO 8601 like 2026-10-27T12:30:00+07:00"))
  .trim()
  .transform((text, { addIssue }) => {
    const parts = EXPORTED_DATE.exec(text);
    if (!parts) return text;
    const [, date = "", hour = "00", minute = "00", second = "00"] = parts;
    if (isAppDay(date) && hour < "24" && minute < "60" && second < "60") return `${date}T${hour}:${minute}:${second}+07:00`;
    addIssue(say("DATE_INVALID", "Date is invalid, use YYYY-MM-DD HH:mm or ISO 8601"));
    return z.NEVER;
  })
  .pipe(moment)
  .meta({ description: '"YYYY-MM-DD HH:mm" or "YYYY-MM-DD" in Vietnam time, or ISO 8601. Empty: now.', example: "2026-10-27 12:30" });

// A row is checked like a new transaction. Its category is named, not chosen by id: the service looks it up.
const NO_TYPE = say("IMPORT_TYPE_INVALID", "Type must be income or expense");
const NO_CATEGORY = say("CATEGORY_REQUIRED", "Category is required");
const importedRow = z.object(
  {
    type: z.string(NO_TYPE).trim().toLowerCase().pipe(z.enum(["income", "expense"], NO_TYPE)).meta({ example: "expense" }),
    category: z.string(NO_CATEGORY).trim().min(1, NO_CATEGORY).meta({ description: "The name of one of your categories of this type", example: "Food" }),
    amount,
    date: cell(cellDate),
    currency: cell(currency),
    note: cell(note),
    tags: cell(tags),
  },
  wrong("Row must be an object")
);
export type ImportedRow = z.output<typeof importedRow>;

// A wrong row does not fail the request: it is what is wrong with it (an ApiError), and the answer lists it
const problemOf = z.unknown().transform((raw) => readProblem(importedRow.safeParse(raw).error!.issues[0]!.message));

const MAX_ROWS = 500;
export const importedRows = z.object({
  rows: z
    .array(importedRow.or(problemOf), wrong("Rows must be a non-empty array"))
    .min(1, wrong("Rows must be a non-empty array"))
    .max(MAX_ROWS, say("IMPORT_TOO_MANY_ROWS", `You can import at most ${MAX_ROWS} rows at a time`)),
});

export const ImportResult = z.strictObject({
  imported: z.number().int().meta({ example: 1 }),
  failed: z.number().int().meta({ example: 1 }),
  errors: z.array(
    z.strictObject({
      row: z.number().int().meta({ description: "The place of the row in the request, 1 is the first", example: 2 }),
      message: z.string().meta({ example: 'Category "Unknown" (expense) not found' }),
      code: z.string().meta({ description: "The codes of a single transaction, IMPORT_TYPE_INVALID or IMPORT_CATEGORY_NOT_FOUND", example: "IMPORT_CATEGORY_NOT_FOUND" }),
      params: z
        .strictObject({ name: z.string(), type: z.string() })
        .optional()
        .meta({ description: "Only with IMPORT_CATEGORY_NOT_FOUND, to translate the message", example: { name: "Unknown", type: "expense" } }),
    })
  ),
});

// ----- Many transactions at once -----

// In lower case, each one once. A malformed id is a 400 here and not a 404: it is part of the body, not of the address.
const MAX_IDS = 200;
const EVERY_ID = wrong("Every id must be a valid transaction id");
const ids = z
  .array(z.string(EVERY_ID).trim().toLowerCase().regex(/^[0-9a-f]{24}$/, EVERY_ID), wrong("Ids must be a non-empty array"))
  .min(1, wrong("Ids must be a non-empty array"))
  .max(MAX_IDS, wrong(`You can change at most ${MAX_IDS} transactions at a time`))
  .transform((list) => [...new Set(list)])
  .meta({ example: ["6720c1b2c3d4e5f601234569", "6720c1b2c3d4e5f60123456a"] });

export const someTransactions = z.object({ ids });
export const movedTransactions = z.object({ ids, categoryId: fields.categoryId });

// ----- Tags -----

export const UsedTag = z.strictObject({ tag: z.string().meta({ example: "work" }), count: z.number().int().meta({ example: 12 }) });

export const deletedCount = z.strictObject({ deleted: z.number().int().meta({ example: 2 }) });
export const updatedCount = z.strictObject({ updated: z.number().int().meta({ example: 2 }) });
