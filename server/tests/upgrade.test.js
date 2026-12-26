import { describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import User from "../src/models/User.js";
import Category from "../src/models/Category.js";
import Transaction from "../src/models/Transaction.js";
import Goal from "../src/models/Goal.js";
import { signToken } from "../src/services/authService.js";
import { DATA_VERSION, upgradeAccount } from "../src/services/upgradeService.js";
import { api, auth } from "./helpers.js";

// An account made by an older version of the app: the seven old default categories, a transaction in one that is not in
// the new list, and a savings goal whose money was added before savings came from a wallet. The first request after the
// update brings it up to date, once, and changes or loses nothing of what the user entered.

const OLD_CATEGORIES = [
  { name: "Food", type: "expense", color: "#F07D62", icon: "utensils" },
  { name: "Transport", type: "expense", color: "#4A9FE3", icon: "bus" },
  { name: "Shopping", type: "expense", color: "#7D8CE8", icon: "shopping-bag" },
  { name: "Bills", type: "expense", color: "#F19A52", icon: "receipt" },
  { name: "Entertainment", type: "expense", color: "#22ADA3", icon: "clapperboard" },
  { name: "Salary", type: "income", color: "#3DB383", icon: "banknote" },
  { name: "Other Income", type: "income", color: "#5D7FD8", icon: "gift" },
];

let counter = 0;

// The documents an older version made, written straight to the database (no dataVersion on the user)
async function oldAccount({ language } = {}) {
  counter += 1;
  const user = await User.create({
    name: "Old account",
    email: `old${counter}-${Date.now()}@example.com`,
    passwordHash: await bcrypt.hash("secret123", 4),
    ...(language ? { preferences: { language } } : {}),
  });
  await User.collection.updateOne({ _id: user._id }, { $unset: { dataVersion: "" } });
  const categories = await Category.insertMany(OLD_CATEGORIES.map((category) => ({ ...category, userId: user._id })));
  const transport = categories.find((category) => category.name === "Transport");
  const transaction = await Transaction.create({ userId: user._id, categoryId: transport._id, type: "expense", amount: 45000, note: "Grab" });
  const goal = await Goal.create({
    userId: user._id,
    name: "Trip",
    targetAmount: 1000000,
    color: "#4A9FE3",
    savedAmount: 300000,
    contributions: [{ amount: 300000, note: "Before wallets", date: new Date("2026-10-01T05:00:00Z") }],
  });
  return { user, token: signToken(user), transport, transaction, goal };
}

const list = (token, language) => {
  const req = api().get("/api/categories").set(auth(token));
  return language ? req.set("X-Language", language) : req;
};

describe("the upgrade of an older account", () => {
  it("adds the new defaults in the language of the app, keeps every old category, and runs only once", async () => {
    const old = await oldAccount();
    const res = await list(old.token, "vi");

    expect(res.status).toBe(200);
    const names = res.body.data.map((c) => `${c.type}:${c.name}`);
    // The old ones are still there...
    for (const category of OLD_CATEGORIES) expect(names).toContain(`${category.type}:${category.name}`);
    // ...next to the new list, named in Vietnamese, with the four debt categories
    for (const name of ["expense:Ăn uống", "expense:Ngân hàng", "income:Lương", "income:Tiền lãi", "debt:Cho vay", "debt:Đi vay", "debt:Thu nợ", "debt:Trả nợ"]) {
      expect(names).toContain(name);
    }
    expect(res.body.data).toHaveLength(OLD_CATEGORIES.length + 19);
    expect((await User.findById(old.user._id)).dataVersion).toBe(DATA_VERSION);

    // The transaction keeps its old category, and nothing else changed
    const transaction = await api().get(`/api/transactions/${old.transaction._id}`).set(auth(old.token));
    expect(transaction.body.data.category).toMatchObject({ _id: String(old.transport._id), name: "Transport" });

    // A second request adds nothing, even when the user deleted a new default in between
    const clothing = res.body.data.find((c) => c.name === "Trang phục");
    await api().delete(`/api/categories/${clothing._id}`).set(auth(old.token));
    const again = await list(old.token, "vi");
    expect(again.body.data).toHaveLength(OLD_CATEGORIES.length + 18);
  });

  it("waits for a request that says its language: the older copy of the app in a browser does not", async () => {
    const old = await oldAccount();
    const first = await list(old.token);
    expect(first.status).toBe(200);
    expect(first.body.data).toHaveLength(OLD_CATEGORIES.length);
    expect((await User.findById(old.user._id)).dataVersion).toBe(0);

    // Saving money with that older copy makes the savings category it needs, and no other one
    const cash = (await api().get("/api/wallets").set(auth(old.token))).body.data[0];
    await api().patch(`/api/wallets/${cash._id}`).set(auth(old.token)).send({ initialBalance: 1000000 });
    const saved = await api().post(`/api/goals/${old.goal._id}/contributions`).set(auth(old.token)).send({ amount: 1000 });
    expect(saved.status).toBe(201);
    expect(await Category.countDocuments({ userId: old.user._id })).toBe(OLD_CATEGORIES.length + 1);

    // The updated app names its language, and the new categories are in it
    const names = (await list(old.token, "vi")).body.data.map((c) => c.name);
    expect(names).toContain("Cho vay");
    expect(names).toContain("Trang phục");
    expect(names).not.toContain("Lend");
    expect(names).not.toContain("Clothing");
    expect(await Category.countDocuments({ userId: old.user._id })).toBe(OLD_CATEGORIES.length + 19 + 1);
    expect((await User.findById(old.user._id)).dataVersion).toBe(DATA_VERSION);
  });

  it("names the new categories in the language saved on the account, and never doubles a name it already has", async () => {
    const old = await oldAccount({ language: "en" });
    // The language of the account comes before the language of the device
    const res = await list(old.token, "vi");
    const names = res.body.data.map((c) => c.name);
    expect(names).toContain("Clothing");
    expect(names).not.toContain("Ăn uống");
    // Food, Entertainment, Salary and Other Income were already there
    expect(names.filter((name) => name === "Food")).toHaveLength(1);
    expect(res.body.data).toHaveLength(OLD_CATEGORIES.length + 19 - 4);
  });

  it("makes each category once when the first requests arrive at the same moment", async () => {
    const old = await oldAccount();
    const answers = await Promise.all(Array.from({ length: 4 }, () => list(old.token, "vi")));
    expect(answers.every((res) => res.status === 200)).toBe(true);

    const all = await Category.find({ userId: old.user._id });
    expect(all).toHaveLength(OLD_CATEGORIES.length + 19 + 1); // and the hidden savings category
    expect(new Set(all.map((c) => `${c.type}:${c.name}`)).size).toBe(all.length);
    expect(await Category.countDocuments({ userId: old.user._id, system: true })).toBe(5);
  });

  it("is safe to run again by hand: it adds only what is missing", async () => {
    const old = await oldAccount();
    await upgradeAccount(old.user._id, "vi");
    await upgradeAccount(old.user._id, "vi");
    expect(await Category.countDocuments({ userId: old.user._id })).toBe(OLD_CATEGORIES.length + 19 + 1);
  });

  it("keeps the money of an older goal, set aside in the default wallet", async () => {
    const old = await oldAccount();
    const goal = await api().get(`/api/goals/${old.goal._id}`).set(auth(old.token));
    expect(goal.body.data).toMatchObject({ savedAmount: 300000, contributions: [{ amount: 300000, note: "Before wallets" }] });

    const cash = (await api().get("/api/wallets").set(auth(old.token))).body.data[0];
    expect(cash).toMatchObject({ isDefault: true, saved: 300000, available: cash.balance - 300000 });
    // It made no savings line: the money was set aside before the lines existed
    expect(await Transaction.countDocuments({ userId: old.user._id, goalId: old.goal._id })).toBe(0);
  });

  it("does nothing for a new account, which starts up to date", async () => {
    const res = await api().post("/api/auth/register").send({ name: "New", email: `new-${Date.now()}@example.com`, password: "secret123" });
    const user = await User.findById(res.body.data.user._id);
    expect(user.dataVersion).toBe(DATA_VERSION);
    expect(res.body.data.user.dataVersion).toBeUndefined();
    expect(await Category.countDocuments({ userId: user._id })).toBe(20);
  });
});
