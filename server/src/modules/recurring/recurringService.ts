import type { z } from "zod";
import { checkVersion } from "../../core/db/version.ts";
import { fail } from "../../core/errors.ts";
import { dayNoon, nextDayStart, todayInVietnam, vietnamDay } from "../../core/time/month.ts";
import { findUsualCategory } from "../categories/categoryService.ts";
import Transaction from "../transactions/Transaction.ts";
import { WALLET_FIELDS, findUsableWallet } from "../wallets/walletService.ts";
import { processDueRules } from "./dueRules.ts";
import RecurringRule, { type RuleDocument } from "./RecurringRule.ts";
import { firstRunDayFrom, nextPeriodStart, type Frequency } from "./recurrence.ts";
import type { newRule, wantedState, wholeRule } from "./recurringSchema.ts";

// The recurring rules themselves. What they create, and when, is in dueRules.ts.

// Shows the category (with its type) and the wallet instead of just their ids
const RELATIONS = [
  { path: "categoryId", select: "name color icon type" },
  { path: "walletId", select: WALLET_FIELDS },
];

// Filtering by userId as well means another user's rule looks like it does not exist (404)
async function findOwned(userId: string, id: string): Promise<RuleDocument> {
  const rule = await RecurringRule.findOne({ _id: id, userId });
  if (!rule) throw fail("RULE_NOT_FOUND", "Recurring rule not found");
  return rule;
}

const noonOrNone = (day: string | null | undefined) => (day ? dayNoon(day) : null);

// What is due comes first, so the page never shows a "next run" date that has already passed
export async function listRules(userId: string) {
  await processDueRules(userId);
  return RecurringRule.find({ userId }).sort({ active: -1, nextRunDate: 1, _id: 1 }).populate(RELATIONS);
}

export async function createRule(userId: string, { startDate, endDate, ...data }: z.output<typeof newRule>) {
  await findUsualCategory(userId, data.categoryId);
  if (data.walletId) await findUsableWallet(userId, data.walletId);
  const start = dayNoon(startDate);
  const rule = await RecurringRule.create({ ...data, userId, startDate: start, nextRunDate: start, endDate: noonOrNone(endDate) });
  return rule.populate(RELATIONS);
}

// The first date of the new schedule after the last transaction the rule created (startDate if it has created none).
// Without this, changing monthly to weekly would create every past week again.
// When only the day moves, the month (or the week) of that transaction has had its run: a salary that came on the 5th and
// comes on the 10th from now on is not booked twice this month. A start date from today on is a date somebody chose.
async function nextRunAfterChange(rule: RuleDocument, frequency: Frequency, startDay: string): Promise<Date> {
  const last = await Transaction.findOne({ recurringRuleId: rule._id }).sort({ date: -1 }).select("date").lean();
  if (!last) return dayNoon(startDay);

  const lastDay = vietnamDay(last.date);
  const onlyDayMoves = rule.frequency === frequency && startDay < todayInVietnam();
  // nextDayStart is 00:00 of the day after the last transaction, so vietnamDay gives that day
  const from = onlyDayMoves ? nextPeriodStart(frequency, lastDay) : vietnamDay(nextDayStart(lastDay));
  return dayNoon(firstRunDayFrom(frequency, startDay, from));
}

// Only the rule changes: the transactions it already created stay as they are
export async function updateRule(userId: string, id: string, { version, startDate, endDate, note = "", walletId, ...data }: z.output<typeof wholeRule>) {
  const rule = await findOwned(userId, id);
  await checkVersion(rule, version, () => rule.populate(RELATIONS));
  await findUsualCategory(userId, data.categoryId);
  if (walletId) await findUsableWallet(userId, walletId);

  const isNewSchedule = rule.frequency !== data.frequency || vietnamDay(rule.startDate) !== startDate;
  if (isNewSchedule) rule.nextRunDate = await nextRunAfterChange(rule, data.frequency, startDate);
  await rule.set({ ...data, note, walletId, startDate: dayNoon(startDate), endDate: noonOrNone(endDate) }).save();
  return rule.populate(RELATIONS);
}

// Turning a rule back on skips the dates that passed while it was off, so pausing does not create a pile of transactions.
// active: the wanted state. A list that somebody looks at can be older than a change on another device, so the rule may be
// like that already. Without it the rule changes to the other state.
export async function toggleRule(userId: string, id: string, { active }: z.output<typeof wantedState>) {
  const rule = await findOwned(userId, id);
  if (active !== rule.active) {
    rule.active = !rule.active;
    const today = todayInVietnam();
    if (rule.active && vietnamDay(rule.nextRunDate) < today) {
      rule.nextRunDate = dayNoon(firstRunDayFrom(rule.frequency, vietnamDay(rule.startDate), today));
    }
    await rule.save();
  }
  return rule.populate(RELATIONS);
}

// The transactions the rule created stay: they are real records of the user's money
export async function deleteRule(userId: string, id: string) {
  const rule = await findOwned(userId, id);
  await rule.deleteOne();
  return { _id: rule._id };
}
