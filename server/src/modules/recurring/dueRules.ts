import { change, currentChange } from "../../core/db/change.ts";
import { EVERYTHING, say, when } from "../../core/events/events.ts";
import { createMemory } from "../../core/memory.ts";
import { dayNoon, nextDayStart, todayInVietnam, vietnamDay } from "../../core/time/month.ts";
import Category from "../categories/Category.ts";
import { openBooks } from "../ledger/books.ts";
import { addTransactions } from "../ledger/store.ts";
import Transaction, { type TransactionDocument } from "../transactions/Transaction.ts";
import { ensureDefaultWallet } from "../wallets/defaultWallet.ts";
import type { WalletDoc } from "../wallets/Wallet.ts";
import RecurringRule, { type RuleDocument } from "./RecurringRule.ts";
import { nextRunDay } from "./recurrence.ts";

// Creates the transactions of the recurring rules that are due, up to today in Vietnam time.
// There is no cron job, because the free Render server sleeps when nobody is using it: the routes that show transactions, or
// numbers made of them, call this first.

// One pass creates at most this many transactions per rule. A rule with more due dates continues on the next request.
const MAX_RUNS_PER_PASS = 60;

// Whose rules were looked at today already, by day and user. They are looked at once a day, and again after one of them
// changed; the requests in between do not ask the database.
export const checkedRules = createMemory<void>(24 * 60 * 60 * 1000);
const keyOf = (userId: string) => `${todayInVietnam()} ${userId}`;
when("changed", (userId, { resources }) => {
  if (resources.includes("recurring") || resources.includes(EVERYTHING)) checkedRules.forget(keyOf(userId));
});

export function processDueRules(userId: string): Promise<void> {
  // A write that is going on looks for itself, as a part of it. It must not wait for a pass that is kept here: that pass waits
  // for its turn behind this very write. And what is rolled back with the write must not count as done.
  if (currentChange()) return runDueRules(userId);
  return checkedRules.get(keyOf(userId), () => runDueRules(userId));
}

// The books of a user (ledger/books.ts) with everything that is due in them. A service that is handed the books of a bigger
// answer reads those as they are, so all parts of that answer show the same moment.
export async function openBooksOfToday(userId: string) {
  await processDueRules(userId);
  return openBooks(userId);
}

// Without a look into the memory: for data that was only just made (demo/demoSeed.ts)
export async function runDueRules(userId: string): Promise<void> {
  const before = nextDayStart(todayInVietnam());
  const due = { userId, active: true, nextRunDate: { $lt: before } };
  if (!(await RecurringRule.exists(due))) return;

  await change(userId, async () => {
    const wallet = await ensureDefaultWallet(userId);
    const created: TransactionDocument[] = [];
    for (const rule of await RecurringRule.find(due)) created.push(...(await runRule(rule, before, wallet._id)));
    if (created.length === 0) return;
    // One notification for the whole pass, not one per transaction
    say("repeated", { transactionIds: created.map(({ id }) => id) });
    // This happens while somebody reads, so no route says it. The rules are looked at again: more may be left to do.
    say("changed", { resources: ["transactions", "recurring"] });
  });
}

// The transactions of the dates of a rule that have come, and the rule moves on to the next one. A date that already has a
// transaction of the rule is passed over: somebody may have moved an older one to that day.
async function runRule(rule: RuleDocument, before: Date, defaultWallet: WalletDoc["_id"]): Promise<TransactionDocument[]> {
  const category = await Category.findById(rule.categoryId).select("type").lean();
  // The savings category is made and used by the app alone, so no rule has it
  if (!category || category.type === "saving") return [];

  const dates: Date[] = [];
  const isDue = () => rule.nextRunDate < before && !(rule.endDate && rule.nextRunDate > rule.endDate);
  while (isDue() && dates.length < MAX_RUNS_PER_PASS) {
    dates.push(rule.nextRunDate);
    rule.nextRunDate = dayNoon(nextRunDay(rule.frequency, vietnamDay(rule.startDate), vietnamDay(rule.nextRunDate)));
  }
  if (dates.length === 0) return [];
  await rule.save();

  const there = await Transaction.find({ recurringRuleId: rule._id, date: { $in: dates } }).select("date").lean();
  const taken = new Set(there.map(({ date }) => date.getTime()));
  const { _id: recurringRuleId, userId, categoryId, amount, note } = rule;
  // The type is copied from the category, like that of every transaction. The wallet of a rule is never an archived one: its
  // rules leave a wallet that is archived or deleted (walletService.ts).
  const fields = { userId, categoryId, walletId: rule.walletId ?? defaultWallet, type: category.type, amount, note, recurringRuleId };
  const missing = dates.filter((date) => !taken.has(date.getTime())).map((date) => ({ ...fields, date }));
  return missing.length > 0 ? addTransactions(missing) : [];
}
