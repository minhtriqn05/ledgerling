import { z } from "zod";
import { say } from "../../../core/errors.ts";
import { DEBT_KINDS, OPENING_KINDS } from "../../debts/debtKinds.ts";
import { MONTH_REGEX } from "../../../core/time/month.ts";
import { CATEGORY_TYPES } from "../../categories/Category.ts";
import { FREQUENCIES } from "../../recurring/recurrence.ts";
import { GOAL_SCENES } from "../../savings/goalScenes.ts";
import { WALLET_TYPES } from "../../wallets/Wallet.ts";

// What GET /users/me/export wrote, as far as it is needed to make everything again. The file has been out of our hands, so
// every value is checked like one from a form. What it holds besides (the name, what is worked out) is not read.

// Raised when the file changes its shape. Files from before it had a number are the first one.
export const BACKUP_VERSION = 1;
// Ten entries a day for more than ten years
const MOST_TRANSACTIONS = 50_000;
const MOST_OTHERS = 2000;
export const BACKUP_BODY_LIMIT = "25mb";

const WRONG = say("BACKUP_INVALID", "This file is not a backup of Ledgerling, or it is damaged");
const id = z.string(WRONG).regex(/^[0-9a-f]{24}$/, WRONG).meta({ example: "68f0c1a2b3c4d5e6f7a8b9c0" });
const words = (max: number) => z.string(WRONG).trim().max(max, WRONG);
const name = (max: number) => words(max).min(1, WRONG).meta({ example: "Food" });
const note = words(200).default("").meta({ example: "Lunch" });
const color = z.string(WRONG).regex(/^#[0-9A-Fa-f]{6}$/, WRONG).meta({ example: "#4A9FE3" });
const day = z.iso.datetime(WRONG).transform((text) => new Date(text));
const whole = z.number(WRONG).refine((amount) => Number.isSafeInteger(amount), WRONG);
const amount = whole.refine((value) => value > 0, WRONG).meta({ example: 45000 });
const signed = whole.refine((value) => value !== 0, WRONG).meta({ example: 45000 });
const other = z.object({ _id: id }, WRONG);
const flag = z.boolean(WRONG).default(false);

const common = { _id: id, createdAt: day.optional() };
const list = <Shape extends z.ZodRawShape>(shape: Shape, most = MOST_OTHERS) =>
  z.array(z.object({ ...common, ...shape }, WRONG), WRONG).max(most, say("BACKUP_TOO_BIG", "This backup holds more than the app can bring in"));

const backup = z.object(
  {
    version: z.literal(BACKUP_VERSION, say("BACKUP_TOO_NEW", "This backup was made by a newer version of the app")).default(BACKUP_VERSION),
    exportedAt: z.iso.datetime(WRONG),
    categories: list({
      name: name(30),
      type: z.enum(CATEGORY_TYPES, WRONG),
      debtKind: z.enum(DEBT_KINDS, WRONG).nullish(),
      system: flag,
      color,
      icon: words(30).nullish().meta({ example: "utensils" }),
    }),
    wallets: list({
      name: name(30),
      type: z.enum(WALLET_TYPES, WRONG),
      color,
      initialBalance: whole.refine((value) => value >= 0, WRONG).default(0).meta({ example: 500000 }),
      archived: flag,
      isDefault: flag,
    }),
    transactions: list(
      {
        category: other,
        wallet: other.nullish(),
        amount: signed,
        note,
        date: day,
        tags: z.array(z.string(WRONG).regex(/^[a-z0-9-]{1,20}$/, WRONG).meta({ example: "work" }), WRONG).max(5, WRONG).default([]),
        recurringRuleId: id.nullish(),
        debt: other.nullish(),
        goal: other.nullish(),
      },
      MOST_TRANSACTIONS
    ),
    transfers: list({ from: other, to: other, amount, note, date: day }),
    budgets: list({ category: other, month: z.string(WRONG).regex(MONTH_REGEX, WRONG).meta({ example: "2026-10" }), amount }),
    debts: list({ kind: z.enum(OPENING_KINDS, WRONG), person: name(60), dueDate: day.nullish() }),
    goals: list({
      name: name(60),
      targetAmount: amount,
      deadline: day.nullish(),
      color,
      scene: z.enum(GOAL_SCENES, WRONG).nullish(),
      contributions: z.array(z.object({ _id: id, amount: signed, note, date: day, walletId: id.nullish() }, WRONG), WRONG).max(MOST_TRANSACTIONS, WRONG).default([]),
    }),
    recurringRules: list({
      category: other,
      wallet: other.nullish(),
      amount,
      note,
      frequency: z.enum(FREQUENCIES, WRONG),
      startDate: day,
      nextRunDate: day,
      endDate: day.nullish(),
      active: flag,
    }),
    templates: list({ name: name(40), category: other, amount, note }),
  },
  WRONG
);
export type Backup = z.output<typeof backup>;

export const newImport = z.object({
  mode: z.enum(["merge", "replace"], say("VALIDATION_ERROR", "Mode must be merge or replace")).meta({
    description: "merge adds what is missing here and changes nothing that is there. replace first deletes everything this account holds.",
    example: "merge",
  }),
  preview: z.boolean().default(false).meta({ description: "true only counts: nothing is saved" }),
  backup: backup.meta({ description: "The file of GET /users/me/export, as it is" }),
});

const count = z.number().int().meta({ example: 12 });
const counts = z.strictObject({ transactions: count, wallets: count, categories: count, budgets: count, debts: count, goals: count, recurringRules: count, templates: count, transfers: count });
export const importResult = z.strictObject({
  exportedAt: z.iso.datetime(),
  inFile: counts.meta({ description: "What the file holds" }),
  added: counts.meta({ description: "What is added by it (with preview: what would be)" }),
});
