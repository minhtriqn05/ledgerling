import { z } from "zod";
import { say } from "../../core/errors.ts";
import { amount, day, dayOrNone, id, note, oneOf, seenVersion } from "../../core/fields.ts";
import { document } from "../../core/http/answers.ts";
import { withId } from "../../core/http/params.ts";
import { CategorySummary } from "../categories/categorySchema.ts";
import { WalletSummary } from "../wallets/walletSchema.ts";
import { FREQUENCIES } from "./recurrence.ts";

const fields = {
  startDate: day("Start date").meta({
    description: "The first run, a day in Vietnam time. A monthly rule on day 29-31 runs on the last day of a shorter month.",
    example: "2026-08-31",
  }),
  endDate: dayOrNone("End date").optional().meta({ description: "The last day that can run, after startDate. null or left out: no end.", example: "2027-08-31" }),
  categoryId: id("Category").meta({ description: "Id of one of your income or expense categories", example: "6720b1b2c3d4e5f601234571" }),
  walletId: id("Wallet")
    .optional()
    .meta({ description: "Id of one of your wallets, not an archived one. Left out: the default wallet", example: "6720f1b2c3d4e5f601234601" }),
  amount: amount.meta({ description: "In whole VND, 1 to 999,999,999,999", example: 3500000 }),
  note: note.optional().meta({ description: "Left out: empty", example: "Rent" }),
  frequency: oneOf(FREQUENCIES, say("VALIDATION_ERROR", "Frequency must be weekly or monthly")).meta({ example: "monthly" }),
};

const endsLater = ({ startDate, endDate }: { startDate: string; endDate?: string | null }) => !endDate || endDate > startDate;
const END_TOO_EARLY = say("END_BEFORE_START", "End date must be after the start date");

export const newRule = z.object(fields).refine(endsLater, END_TOO_EARLY);
// Replaces the whole rule
export const wholeRule = z.object({ ...fields, version: seenVersion }).refine(endsLater, END_TOO_EARLY);

// The wanted state may be left out: the rule then changes to the other one
export const wantedState = z.object({ active: z.boolean(say("VALIDATION_ERROR", "Active must be true or false")).optional() });
export const ruleId = withId("RULE_NOT_FOUND", "Recurring rule not found");

export const RecurringRule = document({
  category: CategorySummary.extend({ type: z.enum(["income", "expense"]) }),
  wallet: WalletSummary.optional().meta({ description: "Where its transactions go. Missing: the default wallet" }),
  amount: z.number().meta({ description: "In VND", example: 3500000 }),
  note: z.string().meta({ example: "Rent" }),
  frequency: z.enum(FREQUENCIES).meta({ example: "monthly" }),
  startDate: z.iso.datetime().meta({ description: "Noon Vietnam time of the start day", example: "2026-08-31T05:00:00.000Z" }),
  nextRunDate: z.iso.datetime().meta({ description: "The next date to create a transaction for", example: "2026-11-30T05:00:00.000Z" }),
  endDate: z.iso.datetime().nullable().meta({ description: "The last day that can run; null means no end", example: null }),
  active: z.boolean().meta({ example: true }),
  ended: z.boolean().meta({ description: "true when nextRunDate is after endDate: the rule will not run again", example: false }),
}).meta({ id: "RecurringRule" });
