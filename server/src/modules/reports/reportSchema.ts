import { z } from "zod";
import { say } from "../../core/errors.ts";
import { month } from "../../core/fields.ts";
import { idField } from "../../core/http/answers.ts";
import { MAX_YEAR, MIN_YEAR } from "../../core/time/month.ts";
import { CategorySummary } from "../categories/categorySchema.ts";
import { MonthTotals } from "../transactions/transactionSchema.ts";
import { INSIGHT_CODES, INSIGHT_TYPES, SEVERITIES } from "./insightRules.ts";

// ----- Questions -----

const CURRENCY = say("CURRENCY_INVALID", "Currency must be a 3-letter ISO code");
// Written exactly like the code: "usd" is refused
const currency = z
  .string(CURRENCY)
  .regex(/^[A-Z]{3}$/, CURRENCY)
  .optional()
  .meta({ description: "Only transactions in this currency are summed (ISO 4217 code in upper case). Left out: VND.", example: "VND" });

export const oneMonth = z.object({
  month: month()
    .optional()
    .meta({
      description:
        'In Vietnam time (UTC+7). Left out: the current month. "2026-10" covers 2026-10-01T00:00+07:00 (inclusive) to 2026-11-01T00:00+07:00 (exclusive).',
      example: "2026-10",
    }),
});
export const monthAndCurrency = oneMonth.extend({ currency });
export type WhichMonth = z.output<typeof monthAndCurrency>;

const YEAR = say("VALIDATION_ERROR", `Year must be a 4-digit year from ${MIN_YEAR} to ${MAX_YEAR}`);
export const yearAndCurrency = z.object({
  year: z
    .string(YEAR)
    .regex(/^\d{4}$/, YEAR)
    .transform(Number)
    .refine((year) => year >= MIN_YEAR && year <= MAX_YEAR, YEAR)
    .optional()
    .meta({ description: `A year from ${MIN_YEAR} to ${MAX_YEAR}. Left out: the current year in Vietnam time.`, example: "2026" }),
  currency,
});
export type WhichYear = z.output<typeof yearAndCurrency>;

// ----- Answers -----

const money = (example: number) => z.number().meta({ example });
const oneOfMonths = z.string().meta({ example: "2026-10" });
const oneCurrency = z.string().meta({ example: "VND" });

// A category with its share of something: the slices of the donut, the first rows of the report
const slice = {
  categoryId: idField,
  name: z.string().meta({ example: "Food" }),
  color: z.string().meta({ example: "#F07D62" }),
  icon: z.string().nullable().meta({ description: "The emoji of the category, or null", example: "🍜" }),
  type: z.enum(["expense", "saving"]).meta({ description: "saving = money set aside for savings goals", example: "expense" }),
  total: money(4800000),
  previousTotal: money(4100000).meta({ description: "The same category in the days of the month before that this month is compared with: a running month with its first days" }),
};

export const Summary = z
  .strictObject({
    currency: oneCurrency,
    ...MonthTotals.shape,
    expenseByCategory: z.array(z.strictObject(slice)).meta({
      description: "The largest total first. A category whose month adds up to 0 or less is left out. The savings lines are in the category of type saving.",
    }),
    byMonth: z
      .array(
        z.strictObject({
          month: oneOfMonths,
          income: money(21500000),
          expense: money(13600000),
          saving: money(2000000).meta({ description: "The savings part of expense" }),
        })
      )
      .meta({ description: "Always 6 months, the oldest first, ending with the chosen one; a month without transactions has 0" }),
    accounts: z
      .strictObject({
        balance: money(12200000),
        saved: money(2000000),
        available: money(10200000).meta({ description: "balance - saved" }),
        payable: money(3000000).meta({ description: "Still to pay back on the open borrow debts" }),
        receivable: money(600000).meta({ description: "Still to collect on the open lend debts" }),
      })
      .meta({ description: "The money now, whatever the month: all the wallets together, and the open debts" }),
    hasTransactions: z
      .boolean()
      .meta({ description: "false only for an account without a single transaction, of any kind and in any month", example: true }),
  })
  .meta({ id: "Summary", description: "Debt transactions (borrow, lend, repay, collect) are neither income nor expense" });

export const Daily = z
  .strictObject({
    month: oneOfMonths,
    currency: oneCurrency,
    days: z.array(
      z.strictObject({
        date: z.string().meta({ example: "2026-12-24" }),
        actual: money(200000).meta({ description: "What was really spent" }),
        saving: money(2000000).meta({ description: "Set aside for savings goals, below 0 when more was taken back" }),
      })
    ),
  })
  .meta({ id: "Daily" });

const balanced = z.strictObject({ income: money(21500000), expense: money(1250000), balance: money(20250000) });
const change = (example: number | null) => z.number().nullable().meta({ example });

export const MonthlyReport = z
  .strictObject({
    month: oneOfMonths,
    currency: oneCurrency,
    totals: balanced,
    previousMonth: z.string().meta({ example: "2026-09" }),
    previousTotals: balanced.meta({ description: "Of the days of the month before that this month is compared with" }),
    changes: z
      .strictObject({ income: change(16.2), expense: change(25), balance: change(15.7) })
      .meta({ description: "Percent change from previousTotals, 1 decimal; null when the previous value is 0. A positive expense change means MORE spending." }),
    topCategories: z
      .array(
        z.strictObject({
          ...slice,
          percent: money(80).meta({ description: "Its share of all the categories with an expense" }),
          previousTotal: money(800000),
          changePercent: change(25).meta({ description: "From the same category in those days of the month before, null when it had 0" }),
        })
      )
      .meta({ description: "Up to 5 expense categories, the biggest first" }),
    dailyExpense: z
      .array(z.strictObject({ date: z.string().meta({ example: "2026-10-01" }), total: money(0), saving: money(0) }))
      .meta({ description: "Every day of the month, 0 for a day without expenses. saving is the part of total set aside for savings goals, below 0 when money was taken back." }),
    previousDailyExpense: z
      .array(money(0))
      .meta({ description: "What went out on every day of the month before, to compare with; savings taken back are left out" }),
    averagePerDay: money(40323).meta({ description: "expense / the days that have started (the whole month when it is over)" }),
    noSpendDays: z.number().int().meta({ description: "Finished days without an expense", example: 27 }),
    largestExpense: z
      .strictObject({ _id: idField, amount: money(1000000), note: z.string().meta({ example: "Electricity" }), date: z.iso.datetime(), category: CategorySummary })
      .nullable()
      .meta({ description: "The biggest single expense, never a savings line; null when there is none" }),
    topTags: z
      .array(z.strictObject({ tag: z.string().meta({ example: "work" }), total: money(250000), count: z.number().int().meta({ example: 3 }) }))
      .meta({ description: "Up to 5 tags with the most expense. A transaction with two tags counts in both." }),
  })
  .meta({ id: "MonthlyReport" });

export const YearlyReport = z
  .strictObject({
    year: z.number().int().meta({ example: 2026 }),
    currency: oneCurrency,
    months: z.array(balanced.extend({ month: oneOfMonths, saving: money(0).meta({ description: "The savings part of expense" }), previousExpense: money(1000000).meta({ description: "The expense of that month a year earlier" }) })).meta({ description: "Always 12, January first; a month without transactions has 0" }),
    totals: balanced,
    topExpenseMonth: z
      .strictObject({ month: oneOfMonths, expense: money(1250000) })
      .nullable()
      .meta({ description: "The month with the most expense (the earlier one when two are equal), null when the year has none" }),
  })
  .meta({ id: "YearlyReport" });

export const InsightList = z
  .strictObject({
    month: oneOfMonths,
    currency: oneCurrency,
    insights: z.array(
      z.strictObject({
        type: z.enum(INSIGHT_TYPES).meta({ example: "savings-rate" }),
        severity: z.enum(SEVERITIES).meta({ example: "success" }),
        message: z.string().meta({ example: "Great! In October 2026 you kept 94% of your income, savings included." }),
        code: z.enum(INSIGHT_CODES).meta({ example: "SAVINGS_GOOD" }),
        params: z.record(z.string(), z.union([z.string(), z.number()])).meta({
          description: "The values of the sentence, to write it in another language. Amounts are VND numbers, month is YYYY-MM, day is YYYY-MM-DD.",
          example: { rate: 94, month: "2026-10", target: 20 },
        }),
        link: z.string().meta({ description: "The page of the app that shows the details", example: "/reports?tab=monthly&month=2026-10" }),
      })
    ),
  })
  .meta({ id: "InsightList" });
