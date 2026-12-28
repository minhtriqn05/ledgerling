import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import Transaction from "../transactions/Transaction.ts";
import { seedDemo } from "../demo/demoSeed.ts";
import { accounts } from "../../core/auth/accounts.ts";
import { rebuildLedger } from "../ledger/ledger.ts";
import { checkedRules } from "../recurring/dueRules.ts";
import { comparedRange, currentMonth, monthRange, shiftMonth } from "../../core/time/month.ts";
import { api, auth, commandsOf, findCategory, registerUser } from "../../../tests/helpers.js";

const get = (token, path) => api().get(`/api${path}`).set(auth(token));
const dataOf = async (token, path) => (await get(token, path)).body.data;

describe("GET /dashboard", () => {
  describe("on the demo account, which has some of everything", () => {
    let token;
    beforeAll(async () => {
      await seedDemo({ password: "demo-secret" });
      token = (await api().post("/api/auth/demo")).body.data.token;
    });

    // This month, a month with data, and one before the first transaction
    it.each([0, -1, -40])("each part is the answer of its own route (month %i)", async (delta) => {
      const month = shiftMonth(currentMonth(), delta);
      const { recent, ...dashboard } = await dataOf(token, `/dashboard?month=${month}`);

      expect(dashboard).toEqual({
        month,
        summary: await dataOf(token, `/stats/summary?month=${month}`),
        daily: await dataOf(token, `/stats/daily?month=${month}`),
        insights: await dataOf(token, `/insights?month=${month}`),
        budgets: await dataOf(token, `/budgets?month=${month}`),
        wallets: await dataOf(token, "/wallets"),
        goals: await dataOf(token, "/goals"),
        debts: await dataOf(token, "/debts"),
      });
      expect(recent).toEqual(await dataOf(token, `/transactions?month=${month}&limit=8`));
    });

    it("shows this month when the request names none", async () => {
      expect((await dataOf(token, "/dashboard")).month).toBe(currentMonth());
    });

    // The database of the live site allows 100 commands per second for everybody together
    it("asks the database at most 15 times, the checks of the first request of a day included", async () => {
      accounts.clear();
      checkedRules.clear();
      const commands = await commandsOf(() => get(token, "/dashboard").expect(200));
      expect(commands.length, commands.join("\n")).toBeLessThanOrEqual(15);
      // While the month is running, the first days of the month before are added up to compare it with them
      const isRunning = comparedRange(currentMonth()).to < monthRange(currentMonth()).from;
      expect(await commandsOf(() => get(token, "/dashboard").expect(200))).toHaveLength(isRunning ? 12 : 11);
    });
  });

  describe("on other accounts", () => {
    let user;
    beforeEach(async () => {
      user = await registerUser();
    });

    it("is empty for a new account, with its Cash wallet", async () => {
      const { summary, budgets, recent, wallets, goals, debts } = await dataOf(user.token, "/dashboard");
      expect(summary).toMatchObject({ totalIncome: 0, totalExpense: 0, hasTransactions: false });
      expect({ budgets, recent, goals, debts }).toEqual({ budgets: [], recent: [], goals: [], debts: [] });
      expect(wallets).toMatchObject([{ name: "Cash", balance: 0 }]);
    });

    it("shows nothing of another user", async () => {
      const other = await registerUser();
      const food = await findCategory(other.token, "Food");
      await api().post("/api/transactions").set(auth(other.token)).send({ categoryId: food._id, amount: 45000 }).expect(201);

      const { recent, summary } = await dataOf(user.token, "/dashboard");
      expect(recent).toEqual([]);
      expect(summary.totalExpense).toBe(0);
    });

    it("names the default wallet on a transaction from before wallets existed", async () => {
      const food = await findCategory(user.token, "Food");
      await Transaction.create({ userId: user.user._id, categoryId: food._id, type: "expense", amount: 45000 });
      await rebuildLedger(user.user._id);

      const { recent, wallets } = await dataOf(user.token, "/dashboard");
      expect(recent[0]).toMatchObject({ amount: 45000, category: { name: "Food" }, wallet: { _id: wallets[0]._id, name: "Cash" } });
      expect(wallets[0].balance).toBe(-45000);
    });

    it("answers 400 for a bad month and 401 without a token", async () => {
      expect((await get(user.token, "/dashboard?month=2026-13")).body).toMatchObject({ success: false, code: "MONTH_INVALID" });
      expect((await api().get("/api/dashboard")).status).toBe(401);
    });
  });
});

describe("GET /lookups", () => {
  let user;
  beforeEach(async () => {
    user = await registerUser();
    const food = await findCategory(user.token, "Food");
    await api().post("/api/transactions").set(auth(user.token)).send({ categoryId: food._id, amount: 45000, tags: ["work"] }).expect(201);
    await api().post("/api/templates").set(auth(user.token)).send({ name: "Lunch", categoryId: food._id, amount: 45000 }).expect(201);
  });

  it("gives each list as its own route does", async () => {
    expect(await dataOf(user.token, "/lookups?lists=categories,wallets,templates,tags")).toEqual({
      categories: await dataOf(user.token, "/categories"),
      wallets: await dataOf(user.token, "/wallets"),
      templates: await dataOf(user.token, "/templates"),
      tags: [{ tag: "work", count: 1 }],
    });
  });

  it("brings the numbers of a month along with the lists", async () => {
    const month = currentMonth();
    expect(await dataOf(user.token, `/lookups?lists=wallets,summary&month=${month}`)).toEqual({
      wallets: await dataOf(user.token, "/wallets"),
      summary: await dataOf(user.token, `/stats/summary?month=${month}`),
    });
    expect((await get(user.token, "/lookups?lists=summary&month=2026-13")).body).toMatchObject({ code: "MONTH_INVALID" });
  });

  it("gives only the lists that were asked for, each one once", async () => {
    expect(Object.keys(await dataOf(user.token, "/lookups?lists=tags,wallets,tags"))).toEqual(["tags", "wallets"]);
  });

  it("shows nothing of another user", async () => {
    const other = await registerUser();
    expect(await dataOf(other.token, "/lookups?lists=templates,tags")).toEqual({ templates: [], tags: [] });
  });

  it.each(["", "?lists=", "?lists=users", "?lists=tags,users", "?lists=__proto__", "?lists=tags&lists=wallets"])(
    "answers 400 for %j",
    async (query) => {
      const { status, body } = await get(user.token, `/lookups${query}`);
      expect(status).toBe(400);
      expect(body).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    }
  );

  it("answers 401 without a token", async () => {
    expect((await api().get("/api/lookups?lists=tags")).status).toBe(401);
  });
});

describe("GET /transactions?totals=true", () => {
  let user;
  const month = currentMonth();
  beforeEach(async () => {
    user = await registerUser();
    for (const [name, amount] of [["Salary", 10000000], ["Food", 45000], ["Food", 55000]]) {
      const category = await findCategory(user.token, name);
      await api().post("/api/transactions").set(auth(user.token)).send({ categoryId: category._id, amount }).expect(201);
    }
  });

  it("adds the numbers of the whole month, whatever the other filters are", async () => {
    const { body } = await get(user.token, `/transactions?month=${month}&type=income&limit=1&totals=true`);
    expect(body.data).toHaveLength(1);
    expect(body.meta).toEqual({
      page: 1,
      limit: 1,
      total: 1,
      totalPages: 1,
      totals: { month, totalIncome: 10000000, totalExpense: 100000, actualExpense: 100000, savingExpense: 0, balance: 9900000 },
    });
    expect(await dataOf(user.token, `/stats/summary?month=${month}`)).toMatchObject(body.meta.totals);
  });

  it("has zeros for a month without transactions, and is left out unless it is asked for", async () => {
    expect((await get(user.token, "/transactions?month=2020-01&totals=true")).body.meta.totals).toMatchObject({ totalIncome: 0, balance: 0 });
    expect((await get(user.token, "/transactions")).body.meta).not.toHaveProperty("totals");
  });

  it("answers 400 together with a date range", async () => {
    expect((await get(user.token, "/transactions?from=2026-10-01&totals=true")).status).toBe(400);
  });
});
