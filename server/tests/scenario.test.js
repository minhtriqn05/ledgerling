import { beforeAll, describe, expect, it } from "vitest";
import { currentMonth } from "../src/core/time/month.ts";
import { api, auth, findCategory, registerUser } from "./helpers.js";

// The check list of the debts and savings update, step by step, on one account that uses the app in Vietnamese:
// one wallet with 10.000.000đ, then savings, a debt borrowed and paid back, a loan collected and one expense.
//
// | Step                                  | Số dư thực tế | Có thể sử dụng | Other result                |
// |---------------------------------------|---------------|----------------|-----------------------------|
// | Tiết kiệm 2.000.000đ                  | 10.000.000đ   | 8.000.000đ     | Đã để dành 2.000.000đ       |
// | Đi vay 5.000.000đ                     | 15.000.000đ   | 13.000.000đ    | Còn phải trả 5.000.000đ     |
// | Trả nợ 2.000.000đ                     | 13.000.000đ   | 11.000.000đ    | Còn phải trả 3.000.000đ     |
// | Cho vay 1.000.000đ                    | 12.000.000đ   | 10.000.000đ    | Còn phải thu 1.000.000đ     |
// | Thu nợ 400.000đ                       | 12.400.000đ   | 10.400.000đ    | Còn phải thu 600.000đ       |
// | Ăn uống 200.000đ (ngân sách 2.000.000đ) | 12.200.000đ | 10.200.000đ    | Ngân sách Ăn uống 10%       |
// In the end: total expense 2.200.000đ (200.000đ spent + 2.000.000đ saved), total income 0đ.

const MONTH = currentMonth();

let user;
let wallet;
let debt;
let loan;
const category = {};
const made = []; // the id of the transaction of each step, in order

const send = (method, path, body) => api()[method](path).set(auth(user.token)).send(body);
const read = async (path) => (await api().get(path).set(auth(user.token))).body.data;

// The numbers of the check list after a step: the wallet, the dashboard totals and the debts still open
async function numbers() {
  const [current, summary] = await Promise.all([read(`/api/wallets/${wallet._id}`), read(`/api/stats/summary?month=${MONTH}`)]);
  return {
    balance: current.balance,
    available: current.available,
    saved: current.saved,
    payable: summary.accounts.payable,
    receivable: summary.accounts.receivable,
  };
}

beforeAll(async () => {
  user = await registerUser({ language: "vi" });
  await send("patch", "/api/users/me/preferences", { language: "vi" });
  for (const [key, name] of [["food", "Ăn uống"], ["repay", "Trả nợ"], ["collect", "Thu nợ"]]) {
    category[key] = await findCategory(user.token, name);
  }
  // Start with one account that holds 10.000.000đ (the default wallet, named Cash)
  const cash = (await read("/api/wallets"))[0];
  wallet = (await send("patch", `/api/wallets/${cash._id}`, { initialBalance: 10000000 })).body.data;
});

describe("the check list, one step after the other", () => {
  it("starts with 10.000.000đ, all of it available", async () => {
    expect(await numbers()).toEqual({ balance: 10000000, available: 10000000, saved: 0, payable: 0, receivable: 0 });
  });

  it("1. Tiết kiệm 2.000.000đ: the balance stays, 8.000.000đ available, 2.000.000đ set aside", async () => {
    const goal = (await send("post", "/api/goals", { name: "Macbook", targetAmount: 15000000, color: "#4A9FE3" })).body.data;
    const res = await send("post", `/api/goals/${goal._id}/contributions`, { amount: 2000000, walletId: wallet._id });
    expect(res.status).toBe(201);

    expect(await numbers()).toEqual({ balance: 10000000, available: 8000000, saved: 2000000, payable: 0, receivable: 0 });
    // The line in the expenses, with the label and the note of the spec
    const [line] = await read(`/api/transactions?month=${MONTH}`);
    expect(line).toMatchObject({ type: "expense", amount: 2000000, note: "Tiết kiệm 2.000.000đ cho Macbook", category: { name: "Tiết kiệm" } });
    made.push(line._id);
  });

  it("2. Đi vay 5.000.000đ: 15.000.000đ in the wallet, 13.000.000đ available, 5.000.000đ still to pay", async () => {
    const res = await send("post", "/api/debts", { kind: "borrow", person: "Anh Nam", amount: 5000000, walletId: wallet._id });
    expect(res.status).toBe(201);
    debt = res.body.data;
    expect(debt.category.name).toBe("Đi vay");
    made.push(debt.openingId);

    expect(await numbers()).toEqual({ balance: 15000000, available: 13000000, saved: 2000000, payable: 5000000, receivable: 0 });
  });

  it("3. Trả nợ 2.000.000đ: 13.000.000đ in the wallet, 11.000.000đ available, 3.000.000đ still to pay", async () => {
    const res = await send("post", "/api/transactions", {
      categoryId: category.repay._id,
      debtId: debt._id,
      amount: 2000000,
      walletId: wallet._id,
    });
    expect(res.status).toBe(201);
    made.push(res.body.data._id);

    expect(await numbers()).toEqual({ balance: 13000000, available: 11000000, saved: 2000000, payable: 3000000, receivable: 0 });
    expect(await read(`/api/debts/${debt._id}`)).toMatchObject({ paid: 2000000, remaining: 3000000, status: "open" });
  });

  it("4. Cho vay 1.000.000đ: 12.000.000đ in the wallet, 10.000.000đ available, 1.000.000đ still to collect", async () => {
    const res = await send("post", "/api/debts", { kind: "lend", person: "Minh", amount: 1000000, walletId: wallet._id });
    expect(res.status).toBe(201);
    loan = res.body.data;
    made.push(loan.openingId);

    expect(await numbers()).toEqual({ balance: 12000000, available: 10000000, saved: 2000000, payable: 3000000, receivable: 1000000 });
  });

  it("5. Thu nợ 400.000đ: 12.400.000đ in the wallet, 10.400.000đ available, 600.000đ still to collect", async () => {
    const res = await send("post", "/api/transactions", {
      categoryId: category.collect._id,
      debtId: loan._id,
      amount: 400000,
      walletId: wallet._id,
    });
    expect(res.status).toBe(201);
    made.push(res.body.data._id);

    expect(await numbers()).toEqual({ balance: 12400000, available: 10400000, saved: 2000000, payable: 3000000, receivable: 600000 });
  });

  it("6. Ăn uống 200.000đ with a 2.000.000đ budget: 12.200.000đ, 10.200.000đ available, the budget at 10%", async () => {
    await send("post", "/api/budgets", { categoryId: category.food._id, month: MONTH, amount: 2000000 });
    const res = await send("post", "/api/transactions", { categoryId: category.food._id, amount: 200000, walletId: wallet._id });
    expect(res.status).toBe(201);
    made.push(res.body.data._id);

    expect(await numbers()).toEqual({ balance: 12200000, available: 10200000, saved: 2000000, payable: 3000000, receivable: 600000 });
    const [budget] = await read(`/api/budgets?month=${MONTH}`);
    // "Ăn uống: 200.000đ / 2.000.000đ (10%), còn 1.800.000đ, Trong tầm kiểm soát"
    expect(budget).toMatchObject({ category: { name: "Ăn uống" }, spent: 200000, amount: 2000000, percent: 10, remaining: 1800000, status: "ok" });
  });

  it("ends with a total expense of 2.200.000đ (200.000đ spent + 2.000.000đ saved) and no income", async () => {
    const summary = await read(`/api/stats/summary?month=${MONTH}`);
    expect(summary).toMatchObject({ totalExpense: 2200000, actualExpense: 200000, savingExpense: 2000000, totalIncome: 0 });
    expect(summary.accounts).toEqual({ balance: 12200000, saved: 2000000, available: 10200000, payable: 3000000, receivable: 600000 });

    // The debt transactions are in the history with their kind, but in neither total
    const list = await read(`/api/transactions?month=${MONTH}&limit=100`);
    expect(list.filter((t) => t.type === "debt").map((t) => t.debtKind).sort()).toEqual(["borrow", "collect", "lend", "repay"]);
    // The daily chart has the same split for today
    const days = (await read(`/api/stats/daily?month=${MONTH}`)).days;
    expect(days.reduce((sum, day) => sum + day.actual, 0)).toBe(200000);
    expect(days.reduce((sum, day) => sum + day.saving, 0)).toBe(2000000);
  });
});

// The transactions of the check list deleted one by one, the last one first. After each of them every number is what it was
// before that step, and in the end nothing is left of the six steps.
describe("the same transactions deleted, the last one first", () => {
  it.each([
    ["Ăn uống 200.000đ", { balance: 12400000, available: 10400000, saved: 2000000, payable: 3000000, receivable: 600000 }, 2000000],
    ["Thu nợ 400.000đ", { balance: 12000000, available: 10000000, saved: 2000000, payable: 3000000, receivable: 1000000 }, 2000000],
    ["Cho vay 1.000.000đ", { balance: 13000000, available: 11000000, saved: 2000000, payable: 3000000, receivable: 0 }, 2000000],
    ["Trả nợ 2.000.000đ", { balance: 15000000, available: 13000000, saved: 2000000, payable: 5000000, receivable: 0 }, 2000000],
    ["Đi vay 5.000.000đ", { balance: 10000000, available: 8000000, saved: 2000000, payable: 0, receivable: 0 }, 2000000],
    ["Tiết kiệm 2.000.000đ", { balance: 10000000, available: 10000000, saved: 0, payable: 0, receivable: 0 }, 0],
  ])("without %s", async (step, expected, totalExpense) => {
    const res = await send("delete", `/api/transactions/${made.pop()}`);
    expect(res.status).toBe(200);

    expect(await numbers()).toEqual(expected);
    expect(await read(`/api/stats/summary?month=${MONTH}`)).toMatchObject({ totalExpense, totalIncome: 0 });
  });

  it("leaves nothing behind: no transaction, no debt, no money in the savings, the budget at 0%", async () => {
    expect(await read(`/api/transactions?month=${MONTH}`)).toEqual([]);
    expect(await read("/api/debts")).toEqual([]);
    expect(await read("/api/goals")).toMatchObject([{ name: "Macbook", savedAmount: 0, progress: 0, completed: false }]);
    expect(await read(`/api/budgets?month=${MONTH}`)).toMatchObject([{ spent: 0, percent: 0, remaining: 2000000, status: "ok" }]);
    const { days } = await read(`/api/stats/daily?month=${MONTH}`);
    expect(days.every((day) => day.actual === 0 && day.saving === 0)).toBe(true);
  });
});
