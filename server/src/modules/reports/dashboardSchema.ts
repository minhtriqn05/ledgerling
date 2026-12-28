import { z } from "zod";
import { say } from "../../core/errors.ts";
import { Budget } from "../budgets/budgetSchema.ts";
import { Category } from "../categories/categorySchema.ts";
import { Debt } from "../debts/debtSchema.ts";
import { Goal } from "../savings/goalSchema.ts";
import { Template } from "../transactions/templateSchema.ts";
import { Transaction, UsedTag } from "../transactions/transactionSchema.ts";
import { Wallet } from "../wallets/walletSchema.ts";
import { Daily, InsightList, Summary, oneMonth } from "./reportSchema.ts";

export const Dashboard = z
  .strictObject({
    month: z.string().meta({ example: "2026-12" }),
    summary: Summary,
    daily: Daily,
    insights: InsightList,
    budgets: z.array(Budget),
    recent: z.array(Transaction).meta({ description: "The 8 newest transactions of the month" }),
    wallets: z.array(Wallet),
    goals: z.array(Goal),
    debts: z.array(Debt),
  })
  .meta({ id: "Dashboard" });

const LISTS = { categories: z.array(Category), wallets: z.array(Wallet), templates: z.array(Template), tags: z.array(UsedTag), summary: Summary };
const NAMES = Object.keys(LISTS) as (keyof typeof LISTS)[];

const PROBLEM = say("VALIDATION_ERROR", `Lists must be one or more of ${NAMES.join(", ")}`);
export const whichLists = oneMonth.extend({
  lists: z
    .string(PROBLEM)
    .transform((text) => [...new Set(text.split(",").map((name) => name.trim()))])
    .pipe(z.array(z.enum(NAMES, PROBLEM)))
    .meta({ description: `One or more of ${NAMES.join(", ")}, with a comma between them`, example: "categories,wallets" }),
});

// Only the lists that were asked for
export const Lookups = z.strictObject(LISTS).partial();
