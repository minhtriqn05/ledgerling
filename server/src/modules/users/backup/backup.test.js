import { beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { api, auth, registerUser } from "../../../../tests/helpers.js";
import { currentMonth, todayInVietnam, vietnamDay } from "../../../core/time/month.ts";
import { seedDemo } from "../../demo/demoSeed.ts";
import User from "../User.ts";

// A copy of everything, taken out of one account and brought into another one, must give every number again

const month = currentMonth();
const read = async (token, path) => {
  const res = await api().get(`/api${path}`).set(auth(token));
  expect(res.status, path).toBe(200);
  return res.body.data;
};
const exportOf = (token) => read(token, "/users/me/export");
const bringIn = (token, backup, wishes = {}) => api().post("/api/users/me/import").set(auth(token)).send({ mode: "merge", backup, ...wishes });
const copyOf = (value) => structuredClone(value);

// Everything that counts money, without the ids: those are new in another account
const withoutIds = (value) => {
  if (Array.isArray(value)) return value.map(withoutIds);
  if (value === null || typeof value !== "object") return value;
  const own = ["_id", "createdAt", "updatedAt", "version", "transactionId", "walletId", "categoryId", "recurringRuleId", "openingId"];
  return Object.fromEntries(Object.entries(value).filter(([key]) => !own.includes(key)).map(([key, part]) => [key, withoutIds(part)]));
};
const inOrder = (list) => withoutIds(list).map((item) => JSON.stringify(item)).sort();

async function numbersOf(token) {
  const [stats, daily, report, yearly, budgets, goals, debts, wallets, rules, templates, transfers, categories] = await Promise.all(
    [`/stats/summary?month=${month}`, `/stats/daily?month=${month}`, `/reports/monthly?month=${month}`, `/reports/yearly?year=${month.slice(0, 4)}`, `/budgets?month=${month}`, "/goals", "/debts", "/wallets", "/recurring", "/templates", "/transfers?limit=50", "/categories"].map((path) => read(token, path))
  );
  const { transactions } = await exportOf(token);
  return {
    stats: withoutIds({ ...stats, expenseByCategory: inOrder(stats.expenseByCategory) }),
    daily: withoutIds(daily),
    report: withoutIds({ ...report, topCategories: inOrder(report.topCategories) }),
    yearly: withoutIds(yearly),
    ...Object.fromEntries(Object.entries({ budgets, goals, debts, wallets, rules, templates, transfers, categories, transactions }).map(([name, list]) => [name, inOrder(list)])),
  };
}

let demo;
let file;
beforeAll(async () => {
  // It has something of every kind
  await seedDemo({ password: "demo-secret" });
  demo = (await api().post("/api/auth/demo")).body.data;
  file = await exportOf(demo.token);
}, 60_000);

describe("a backup in another account", () => {
  it("gives every number again: wallets, debts, savings, budgets, reports", async () => {
    // The defaults of the new account have the names of the file
    const user = await registerUser({ language: "vi" });
    const res = await bringIn(user.token, file);
    expect(res.status).toBe(200);
    expect(res.body.data.inFile.transactions).toBe(file.transactions.length);
    expect(res.body.data.added.transactions).toBe(file.transactions.length);

    const [mine, theirs] = [await numbersOf(user.token), await numbersOf(demo.token)];
    for (const part of Object.keys(theirs)) expect(mine[part], part).toEqual(theirs[part]);
    // The account stays the one it was
    expect(await read(user.token, "/auth/me")).toMatchObject({ email: user.email, name: "Test User" });
  });

  it("goes on like any other: a new expense counts, and a debt can be paid back", async () => {
    const user = await registerUser();
    await bringIn(user.token, file);
    const debt = (await read(user.token, "/debts")).find(({ kind, remaining }) => kind === "borrow" && remaining > 1000);
    const repay = (await read(user.token, "/categories")).find(({ debtKind }) => debtKind === "repay");
    const paid = await api().post("/api/transactions").set(auth(user.token)).send({ categoryId: repay._id, debtId: debt._id, amount: 1000 });
    expect(paid.status).toBe(201);
    expect((await read(user.token, `/debts/${debt._id}`)).remaining).toBe(debt.remaining - 1000);
  });

  it("adds nothing when it is brought in a second time", async () => {
    const user = await registerUser();
    await bringIn(user.token, file);
    const before = await numbersOf(user.token);
    const again = await bringIn(user.token, file);
    expect(Object.values(again.body.data.added).every((number) => number === 0)).toBe(true);
    expect(await numbersOf(user.token)).toEqual(before);
  });

  it("adds nothing to the account it was taken from, but brings back what was deleted there since", async () => {
    const user = await registerUser();
    await bringIn(user.token, file);
    const own = await exportOf(user.token);
    const before = await numbersOf(user.token);
    const lunch = own.transactions.find(({ debt, goal }) => !debt && !goal);
    await api().delete(`/api/transactions/${lunch._id}`).set(auth(user.token)).expect(200);

    const res = await bringIn(user.token, own);
    expect(res.body.data.added).toMatchObject({ transactions: 1, wallets: 0, categories: 0, debts: 0, goals: 0 });
    expect(await numbersOf(user.token)).toEqual(before);
  });

  it("keeps what was there with merge, and takes its place with replace", async () => {
    const user = await registerUser({ language: "vi" });
    const food = (await read(user.token, "/categories")).find(({ name }) => name === "Ăn uống");
    await api().post("/api/transactions").set(auth(user.token)).send({ categoryId: food._id, amount: 777 }).expect(201);
    await bringIn(user.token, file);
    expect((await exportOf(user.token)).transactions).toHaveLength(file.transactions.length + 1);

    expect((await bringIn(user.token, file, { mode: "replace" })).status).toBe(200);
    const mine = await numbersOf(user.token);
    const theirs = await numbersOf(demo.token);
    for (const part of Object.keys(theirs)) expect(mine[part], part).toEqual(theirs[part]);
  });
});

describe("a look at it first", () => {
  it("says what would be added, and saves nothing", async () => {
    const user = await registerUser();
    const before = await numbersOf(user.token);
    for (const mode of ["merge", "replace"]) {
      const look = await bringIn(user.token, file, { mode, preview: true });
      expect(look.status).toBe(200);
      expect(look.body.data.exportedAt).toBe(file.exportedAt);
      expect(await numbersOf(user.token)).toEqual(before);
      if (mode === "merge") expect(look.body.data.added).toEqual((await bringIn(await registerUser().then(({ token }) => token), file)).body.data.added);
    }
  });
});

describe("a file that is damaged or was changed by hand", () => {
  const debtLine = (copy, kinds) => copy.transactions.find(({ category, debt }) => debt && kinds.includes(copy.categories.find(({ _id }) => _id === category._id).debtKind));
  const broken = [
    ["is no backup", () => ({ hello: "world" })],
    ["is no object", () => "text"],
    ["lost its wallets", (copy) => ({ ...copy, wallets: [] })],
    ["lost a list", ({ budgets: _budgets, ...copy }) => copy],
    ["has an amount that is a text", (copy) => { copy.transactions[0].amount = "45000"; return copy; }],
    ["has an amount below zero", (copy) => { copy.transactions.find(({ goal }) => !goal).amount = -5; return copy; }],
    ["has half a dong", (copy) => { copy.transactions[0].amount = 0.5; return copy; }],
    ["names a category it does not hold", (copy) => { copy.transactions.at(-1).category._id = "0".repeat(24); return copy; }],
    ["pays back more than was borrowed", (copy) => { debtLine(copy, ["repay", "collect"]).amount = 999_999_999_999; return copy; }],
    ["has a debt without its beginning", (copy) => ({ ...copy, transactions: copy.transactions.filter((line) => line !== debtLine(copy, ["borrow", "lend"])) })],
    ["has savings that do not match", (copy) => { copy.transactions.find(({ goal }) => goal).amount += 1; return copy; }],
    ["holds the same transaction twice", (copy) => ({ ...copy, transactions: [...copy.transactions, copy.transactions[0]] })],
    ["carries an operator of the database", (copy) => { copy.transactions[0].note = { $gt: "" }; return copy; }],
  ];

  it.each(broken)("changes nothing when it %s", async (_how, harm) => {
    const user = await registerUser();
    const before = await exportOf(user.token);
    const res = await bringIn(user.token, harm(copyOf(file)), { mode: "replace" });
    expect(res.status).toBe(400);
    const after = await exportOf(user.token);
    expect({ ...after, exportedAt: 0, profile: 0 }).toEqual({ ...before, exportedAt: 0, profile: 0 });
  });

  it("changes nothing when the database gives up in the middle", async () => {
    const user = await registerUser();
    const before = await exportOf(user.token);
    const Transfer = mongoose.models.Transfer;
    const usual = Transfer.insertMany;
    Transfer.insertMany = () => Promise.reject(new Error("no connection"));
    try {
      expect((await bringIn(user.token, file, { mode: "replace" })).status).toBe(500);
    } finally {
      Transfer.insertMany = usual;
    }
    expect({ ...(await exportOf(user.token)), exportedAt: 0, profile: 0 }).toEqual({ ...before, exportedAt: 0, profile: 0 });
  });

  it("says when it comes from a newer app", async () => {
    const user = await registerUser();
    expect((await bringIn(user.token, { ...file, version: 2 })).body.code).toBe("BACKUP_TOO_NEW");
  });

  it("reads one from before the files had a number", async () => {
    const user = await registerUser();
    const old = copyOf(file);
    delete old.version;
    expect((await bringIn(user.token, old)).status).toBe(200);
  });
});

describe("whose it is", () => {
  it("gives nobody the documents of somebody else, also when the file names their ids", async () => {
    const [owner, thief] = [await registerUser(), await registerUser()];
    await bringIn(owner.token, file);
    const own = await exportOf(owner.token);
    const before = await numbersOf(owner.token);
    await bringIn(thief.token, own);
    await bringIn(thief.token, own, { mode: "replace" });
    expect(await numbersOf(owner.token)).toEqual(before);
    const ids = new Set(own.transactions.map(({ _id }) => _id));
    expect((await exportOf(thief.token)).transactions.some(({ _id }) => ids.has(_id))).toBe(false);
  });

  it("needs an account, and not the one of the demo", async () => {
    expect((await api().post("/api/users/me/import").send({ mode: "merge", backup: file })).status).toBe(401);
    expect((await bringIn(demo.token, file)).body.code).toBe("DEMO_READ_ONLY");
  });
});

describe("the day of the last backup", () => {
  it("is written down for the owner, and not for the demo", async () => {
    const user = await registerUser();
    expect((await read(user.token, "/auth/me")).lastBackupAt).toBeUndefined();
    await exportOf(user.token);
    expect(vietnamDay(new Date((await read(user.token, "/auth/me")).lastBackupAt))).toBe(todayInVietnam());
    expect((await User.findById(demo.user._id).lean()).lastBackupAt).toBeUndefined();
  });
});
