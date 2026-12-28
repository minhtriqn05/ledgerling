import { beforeAll, describe, expect, it } from "vitest";
import { api, auth, findCategory, registerUser } from "../../../tests/helpers.js";

// A small, known set of transactions; every expected number below is worked out by hand.
//
// October 2026 (VND):  income  Salary 20,000,000 + Other Income 1,500,000           = 21,500,000
//                      expense Food 120,000 + 80,000 = 200,000, Home 1,000,000,
//                              Health 50,000 (23:30 on 31 Oct)                    =  1,250,000
//                      balance 21,500,000 - 1,250,000                               = 20,250,000
// Not counted in October: a USD expense, a November expense (00:30 on 1 Nov), another user's expense.
// August 2026: one Food expense of 300,000 (for the 6-month chart).

let user;

beforeAll(async () => {
  user = await registerUser();
  const other = await registerUser();
  const cat = {};
  for (const name of ["Food", "Home", "Health", "Salary", "Other Income"]) {
    cat[name] = (await findCategory(user.token, name))._id;
  }
  const otherFood = (await findCategory(other.token, "Food"))._id;

  const add = (token, categoryId, amount, date, extra = {}) =>
    api().post("/api/transactions").set(auth(token)).send({ categoryId, amount, date, ...extra });

  await add(user.token, cat.Salary, 20000000, "2026-10-01T08:00:00+07:00");
  await add(user.token, cat["Other Income"], 1500000, "2026-10-15T10:00:00+07:00");
  await add(user.token, cat.Food, 120000, "2026-10-03T12:00:00+07:00");
  await add(user.token, cat.Food, 80000, "2026-10-20T19:00:00+07:00");
  await add(user.token, cat.Home, 1000000, "2026-10-10T09:00:00+07:00");
  await add(user.token, cat.Health, 50000, "2026-10-31T23:30:00+07:00");
  await add(user.token, cat.Food, 999, "2026-10-12T12:00:00+07:00", { currency: "USD" });
  await add(user.token, cat.Food, 70000, "2026-11-01T00:30:00+07:00");
  await add(user.token, cat.Food, 300000, "2026-08-08T12:00:00+07:00");
  await add(other.token, otherFood, 5000000, "2026-10-05T12:00:00+07:00");
});

describe("GET /api/stats/summary", () => {
  it("needs a token (401)", async () => {
    expect((await api().get("/api/stats/summary?month=2026-10")).status).toBe(401);
  });

  it("matches the totals worked out by hand", async () => {
    const res = await api().get("/api/stats/summary?month=2026-10").set(auth(user.token));

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      month: "2026-10",
      currency: "VND",
      totalIncome: 21500000,
      totalExpense: 1250000,
      balance: 20250000,
    });
  });

  it("splits the expense by category, biggest first", async () => {
    const res = await api().get("/api/stats/summary?month=2026-10").set(auth(user.token));
    const rows = res.body.data.expenseByCategory.map(({ name, total }) => ({ name, total }));

    expect(rows).toEqual([
      { name: "Home", total: 1000000 },
      { name: "Food", total: 200000 },
      { name: "Health", total: 50000 },
    ]);
    expect(res.body.data.expenseByCategory[0].color).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });

  it("says what each category was in the same days of the month before, as the monthly report does", async () => {
    const { token } = await registerUser();
    for (const [name, amount, date] of [["Food", 70000, "2026-09-12"], ["Food", 90000, "2026-10-12"], ["Home", 1000000, "2026-10-05"]]) {
      const category = await findCategory(token, name);
      await api().post("/api/transactions").set(auth(token)).send({ categoryId: category._id, amount, date: `${date}T05:00:00.000Z` }).expect(201);
    }
    const summary = await api().get("/api/stats/summary?month=2026-10").set(auth(token));
    const report = await api().get("/api/reports/monthly?month=2026-10").set(auth(token));

    const previousOf = (rows) => Object.fromEntries(rows.map(({ name, previousTotal }) => [name, previousTotal]));
    expect(previousOf(summary.body.data.expenseByCategory)).toEqual({ Home: 0, Food: 70000 });
    expect(previousOf(report.body.data.topCategories)).toEqual(previousOf(summary.body.data.expenseByCategory));
  });

  it("returns 6 months for the chart, oldest first, with 0 for empty months", async () => {
    const res = await api().get("/api/stats/summary?month=2026-10").set(auth(user.token));

    expect(res.body.data.byMonth).toEqual([
      { month: "2026-05", income: 0, expense: 0, saving: 0 },
      { month: "2026-06", income: 0, expense: 0, saving: 0 },
      { month: "2026-07", income: 0, expense: 0, saving: 0 },
      { month: "2026-08", income: 0, expense: 300000, saving: 0 },
      { month: "2026-09", income: 0, expense: 0, saving: 0 },
      { month: "2026-10", income: 21500000, expense: 1250000, saving: 0 },
    ]);
  });

  it("counts only the chosen currency", async () => {
    const res = await api().get("/api/stats/summary?month=2026-10&currency=USD").set(auth(user.token));
    expect(res.body.data).toMatchObject({ totalIncome: 0, totalExpense: 999, balance: -999 });
  });

  it("counts 00:30 on 1 Nov (Vietnam time) in November", async () => {
    const res = await api().get("/api/stats/summary?month=2026-11").set(auth(user.token));
    expect(res.body.data).toMatchObject({ totalIncome: 0, totalExpense: 70000, balance: -70000 });
  });

  it.each([
    ["month=2026-1", "Month must be in YYYY-MM format"],
    ["currency=usd", "Currency must be a 3-letter ISO code"],
  ])("refuses an invalid query %s (400)", async (query, message) => {
    const res = await api().get(`/api/stats/summary?${query}`).set(auth(user.token));
    expect(res.status).toBe(400);
    expect(res.body.message).toBe(message);
  });
});

describe("hasTransactions of the summary", () => {
  const summaryOf = async (token, month) =>
    (await api().get(`/api/stats/summary${month ? `?month=${month}` : ""}`).set(auth(token))).body.data;

  it("is false for a new account, also with money in its wallet and a budget", async () => {
    const fresh = await registerUser();
    const [cash] = (await api().get("/api/wallets").set(auth(fresh.token))).body.data;
    await api().patch(`/api/wallets/${cash._id}`).set(auth(fresh.token)).send({ initialBalance: 10000000 });
    const food = await findCategory(fresh.token, "Food");
    await api().post("/api/budgets").set(auth(fresh.token)).send({ categoryId: food._id, month: "2026-10", amount: 2000000 });

    expect(await summaryOf(fresh.token, "2026-10")).toMatchObject({ hasTransactions: false, accounts: { balance: 10000000 } });
  });

  it("is true when the totals add up to 0: a debt borrowed and paid back, or money set aside and taken back", async () => {
    const someone = await registerUser();
    const send = (path, body) => api().post(path).set(auth(someone.token)).send(body);
    const debt = (await send("/api/debts", { kind: "borrow", person: "Anh Nam", amount: 5000000 })).body.data;
    const repay = await findCategory(someone.token, "Repay debt");
    expect((await send("/api/transactions", { categoryId: repay._id, debtId: debt._id, amount: 5000000 })).status).toBe(201);

    const summary = await summaryOf(someone.token);
    expect(summary).toMatchObject({ hasTransactions: true, totalIncome: 0, totalExpense: 0 });
    expect(summary.accounts).toMatchObject({ payable: 0, receivable: 0 });
    expect(summary.byMonth.every((m) => m.income === 0 && m.expense === 0)).toBe(true);
  });

  it("is true for a month far from every transaction of the account", async () => {
    expect((await summaryOf(user.token, "2020-01")).hasTransactions).toBe(true);
  });
});

describe("GET /api/stats/daily", () => {
  it("needs a token (401)", async () => {
    expect((await api().get("/api/stats/daily?month=2026-10")).status).toBe(401);
  });

  it("has every day of the month, the 1st first, with 0 for a day without expenses", async () => {
    const res = await api().get("/api/stats/daily?month=2026-10").set(auth(user.token));

    expect(res.status).toBe(200);
    expect(res.body.data.month).toBe("2026-10");
    const { days } = res.body.data;
    expect(days).toHaveLength(31);
    expect(days[0]).toEqual({ date: "2026-10-01", actual: 0, saving: 0 });
    const spent = Object.fromEntries(days.filter((d) => d.actual > 0).map((d) => [d.date, d.actual]));
    // 23:30 on 31 Oct is still 31 Oct in Vietnam; the USD expense and 00:30 on 1 Nov are not in it
    expect(spent).toEqual({ "2026-10-03": 120000, "2026-10-10": 1000000, "2026-10-20": 80000, "2026-10-31": 50000 });
    expect(days.reduce((sum, day) => sum + day.actual, 0)).toBe(1250000);
    expect(days.every((day) => day.saving === 0)).toBe(true);
  });

  it("refuses an invalid month or currency (400)", async () => {
    const res = await api().get("/api/stats/daily?month=2026-13").set(auth(user.token));
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("MONTH_INVALID");
    expect((await api().get("/api/stats/daily?currency=usd").set(auth(user.token))).body.code).toBe("CURRENCY_INVALID");
  });
});

describe("the savings part of the expenses and the money of the accounts", () => {
  it("splits the expense into what was spent and what was set aside, and adds up every wallet", async () => {
    const saver = await registerUser();
    const send = (method, path, body) => api()[method](path).set(auth(saver.token)).send(body);
    const cash = (await send("get", "/api/wallets")).body.data[0];
    await send("patch", `/api/wallets/${cash._id}`, { initialBalance: 5000000 });
    const food = await findCategory(saver.token, "Food");
    await send("post", "/api/transactions", { categoryId: food._id, amount: 100000, date: "2026-10-05T12:00:00+07:00" });
    const goal = (await send("post", "/api/goals", { name: "Trip", targetAmount: 3000000, color: "#4A9FE3" })).body.data;
    await send("post", `/api/goals/${goal._id}/contributions`, { amount: 1000000, date: "2026-10-05" });
    await send("post", `/api/goals/${goal._id}/contributions`, { amount: -250000, date: "2026-10-06" });

    const summary = (await send("get", "/api/stats/summary?month=2026-10")).body.data;
    expect(summary).toMatchObject({ totalExpense: 850000, actualExpense: 100000, savingExpense: 750000, totalIncome: 0, balance: -850000 });
    expect(summary.byMonth.at(-1)).toEqual({ month: "2026-10", income: 0, expense: 850000, saving: 750000 });
    // The savings category is in the expenses of the month, with its type
    expect(summary.expenseByCategory.map((c) => [c.name, c.type, c.total])).toEqual([
      ["Savings", "saving", 750000],
      ["Food", "expense", 100000],
    ]);
    // The balance did not change when money was set aside
    expect(summary.accounts).toEqual({ balance: 4900000, saved: 750000, available: 4150000, payable: 0, receivable: 0 });

    const days = (await send("get", "/api/stats/daily?month=2026-10")).body.data.days;
    expect(days.find((d) => d.date === "2026-10-05")).toEqual({ date: "2026-10-05", actual: 100000, saving: 1000000 });
    // A day when more was taken back than set aside has a negative savings part
    expect(days.find((d) => d.date === "2026-10-06")).toEqual({ date: "2026-10-06", actual: 0, saving: -250000 });
  });
});
