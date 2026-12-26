import * as fc from "fast-check";
import mongoose from "mongoose";
import { describe, expect, it } from "vitest";
import { change } from "../../core/db/change.ts";
import Transaction from "../transactions/Transaction.ts";
import Transfer from "../wallets/Transfer.ts";
import LedgerMonth from "./LedgerMonth.ts";
import { checkLedger, isLedgerReady, rebuildLedger } from "./ledger.ts";
import { oldSums } from "./oldSums.js";
import * as store from "./store.ts";

// Every number of the app comes from the ledger. So, whatever a user does and in whatever order: its sums are those of the
// transactions themselves, and thrown away and made again they are the same.

const id = () => new mongoose.Types.ObjectId();
const WALLETS = [id(), id(), id()];
const CATEGORIES = [id(), id(), id()];
const GOAL = id();
const TAGS = ["food", "work", "trip"];

// Three months, with the first and the last moment of a month in Vietnam (17:00 UTC) more often than chance would have it
const EDGES = ["2026-08-31T16:59:59.999Z", "2026-08-31T17:00:00Z", "2026-09-30T16:59:59.999Z", "2026-09-30T17:00:00Z", "2026-10-31T16:59:59.999Z"];
const date = fc.oneof(
  fc.constantFrom(...EDGES).map((text) => new Date(text)),
  fc.date({ min: new Date("2026-08-20T00:00:00Z"), max: new Date("2026-11-05T00:00:00Z"), noInvalidDate: true })
);
const amount = fc.oneof(fc.integer({ min: 1, max: 500_000 }), fc.integer({ min: 1, max: 100_000_000_000 }));

const money = fc.record({
  kind: fc.constantFrom("income", "expense", "expense", "saving", "taken back", "borrow", "lend", "repay", "collect"),
  // One of four has no wallet: from before wallets existed
  wallet: fc.constantFrom(...WALLETS, undefined),
  category: fc.constantFrom(...CATEGORIES),
  isFromRule: fc.boolean(),
  tags: fc.subarray(TAGS),
  currency: fc.constantFrom("VND", "VND", "VND", "USD"),
  amount,
  date,
});
const which = fc.nat({ max: 1000 });
const operation = fc.oneof(
  { weight: 4, arbitrary: money.map((fields) => ({ do: "add", fields })) },
  { weight: 1, arbitrary: fc.array(money, { minLength: 1, maxLength: 4 }).map((list) => ({ do: "import", list })) },
  { weight: 2, arbitrary: fc.record({ which, fields: money }).map((one) => ({ do: "change", ...one })) },
  { weight: 1, arbitrary: fc.record({ which: fc.array(which, { maxLength: 4 }), category: fc.constantFrom(...CATEGORIES) }).map((one) => ({ do: "change many", ...one })) },
  { weight: 2, arbitrary: fc.array(which, { minLength: 1, maxLength: 3 }).map((list) => ({ do: "remove", which: list })) },
  { weight: 2, arbitrary: fc.record({ ends: fc.shuffledSubarray(WALLETS, { minLength: 2, maxLength: 2 }), amount, date }).map((one) => ({ do: "transfer", ...one })) },
  { weight: 1, arbitrary: which.map((one) => ({ do: "remove transfer", which: one })) }
);
// A few requests, each with a few writes: an import, a bulk change and a debt with its payment write more than one line
const sequence = fc.array(fc.array(operation, { minLength: 1, maxLength: 4 }), { minLength: 1, maxLength: 4 });

const TYPES = { income: "income", expense: "expense", saving: "expense", "taken back": "expense" };
const fieldsOf = ({ kind, wallet, category, isFromRule, amount: size, ...fields }) => ({
  ...fields,
  // A rule of its own each time: one rule makes one transaction at a moment at most
  recurringRuleId: isFromRule ? id() : undefined,
  walletId: wallet,
  categoryId: category,
  amount: kind === "taken back" ? -size : size,
  type: TYPES[kind] ?? "debt",
  debtKind: TYPES[kind] ? undefined : kind,
  goalId: ["saving", "taken back"].includes(kind) ? GOAL : undefined,
});

async function run(userId, one) {
  const all = await Transaction.find({ userId }).sort({ _id: 1 });
  const pick = (numbers) => (all.length === 0 ? [] : [...new Set(numbers.map((number) => all[number % all.length]))]);
  if (one.do === "add") return store.addTransaction({ userId, ...fieldsOf(one.fields) });
  if (one.do === "import") return store.addTransactions(one.list.map((fields) => ({ userId, ...fieldsOf(fields) })));
  if (one.do === "change") return pick([one.which]).length && store.changeTransaction(pick([one.which])[0], fieldsOf(one.fields));
  if (one.do === "change many") return store.changeTransactions(userId, pick(one.which), { categoryId: one.category });
  if (one.do === "remove") return store.removeTransactions(userId, pick(one.which));
  if (one.do === "transfer") return store.addTransfer({ userId, fromWalletId: one.ends[0], toWalletId: one.ends[1], amount: one.amount, date: one.date });
  const transfers = await Transfer.find({ userId }).sort({ _id: 1 });
  return transfers.length > 0 && store.removeTransfer(transfers[one.which % transfers.length]);
}

const monthsOf = (userId) => LedgerMonth.find({ userId }).select("-_id -__v").sort({ month: 1, currency: 1 }).lean();

// The kept sums in the shape of oldSums.js
function kept(months) {
  const sums = { wallets: {}, months: {}, days: {}, categories: {}, tags: {} };
  for (const { month, currency, count, totals, wallets, categories, days, tags } of months) {
    const key = `${month} ${currency}`;
    if (count > 0) sums.months[key] = { ...totals, count };
    for (const { walletId, ...row } of currency === "VND" ? wallets : []) {
      const wallet = (sums.wallets[String(walletId)] ??= {});
      for (const [name, value] of Object.entries(row)) wallet[name] = (wallet[name] ?? 0) + value;
    }
    for (const { day, expense, saving } of days) sums.days[`${day} ${currency}`] = { expense, saving };
    for (const { categoryId, expense, spentOn, paidOnce } of categories) if (spentOn > 0) sums.categories[`${key} ${categoryId}`] = { expense, spentOn, paidOnce };
    for (const { tag, ...row } of tags) sums.tags[`${key} ${tag}`] = row;
  }
  return sums;
}
// A row of zeros says the same as no row: a day with an income only, a wallet that has only seen savings
const withoutZeros = (sums) =>
  Object.fromEntries(Object.entries(sums).map(([name, table]) => [name, Object.fromEntries(Object.entries(table).filter(([, row]) => Object.values(row).some((value) => value !== 0)))]));

async function live(requests) {
  const userId = String(id());
  for (const operations of requests) {
    await change(userId, async () => {
      for (const one of operations) await run(userId, one);
    });
  }
  const months = await monthsOf(userId);
  expect(withoutZeros(kept(months))).toEqual(withoutZeros(await oldSums(new mongoose.Types.ObjectId(userId))));

  expect(await checkLedger(userId)).toBe(false); // it has never been made from nothing
  expect(await monthsOf(userId)).toEqual(months);
  expect(await checkLedger(userId)).toBe(true);
  return months.length;
}

describe("the ledger", () => {
  // Ten users at the same time, a hundred times: a thousand lives
  const USERS = 10;
  const RUNS = 100;

  it(`has the sums of the transactions after ${USERS * RUNS} random series of writes, and made from nothing they are the same`, { timeout: 180_000 }, async () => {
    let months = 0;
    await fc.assert(
      fc.asyncProperty(fc.array(sequence, { minLength: USERS, maxLength: USERS }), async (users) => {
        for (const count of await Promise.all(users.map(live))) months += count;
      }),
      { numRuns: RUNS, seed: 20261225 }
    );
    // The series did write something
    expect(months).toBeGreaterThan(USERS * RUNS);
  });

  it("notices what another version of the server has written behind its back, and makes the sums again", async () => {
    const userId = String(id());
    const lunch = { userId, categoryId: CATEGORIES[0], walletId: WALLETS[0], type: "expense", amount: 45000, date: new Date("2026-10-05T05:00:00Z") };
    await change(userId, () => store.addTransaction(lunch));
    await rebuildLedger(userId);
    expect(await checkLedger(userId)).toBe(true);

    await Transaction.collection.insertOne({ ...lunch, userId: new mongoose.Types.ObjectId(userId), currency: "VND", amount: 30000, tags: [] });
    expect((await monthsOf(userId))[0].totals.expense).toBe(45000);
    expect(await checkLedger(userId)).toBe(false);
    expect((await monthsOf(userId))[0].totals.expense).toBe(75000);
    expect(await checkLedger(userId)).toBe(true);
  });

  it("of an account without anything is ready too", async () => {
    const userId = String(id());
    expect(await isLedgerReady(userId)).toBe(false);
    expect(await checkLedger(userId)).toBe(false);
    expect(await isLedgerReady(userId)).toBe(true);
    expect(await checkLedger(userId)).toBe(true);
  });
});
