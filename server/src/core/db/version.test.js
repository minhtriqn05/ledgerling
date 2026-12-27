import mongoose from "mongoose";
import { beforeEach, describe, expect, it } from "vitest";
import { api, auth, findCategory, fundCash, registerUser } from "../../../tests/helpers.js";
import { currentMonth } from "../time/month.ts";

// The phone and the laptop change the same thing. The one that is slower must not write over what it has never seen.

let user;
let food;
beforeEach(async () => {
  user = await registerUser();
  food = await findCategory(user.token, "Food");
  await fundCash(user.token);
});

const send = (method, path, body) => api()[method](`/api${path}`).set(auth(user.token)).send(body);
const made = async (path, body) => (await send("post", path, body).expect(201)).body.data;

const GOAL = { name: "Trip", targetAmount: 5000000, color: "#4A9FE3" };
const RULE = () => ({ categoryId: food._id, amount: 100000, frequency: "monthly", startDate: "2099-01-01" });
// Each kind of document that can be changed: how it is made, and two different changes of it
const KINDS = [
  ["a transaction", "/transactions", () => ({ categoryId: food._id, amount: 45000 }), "patch", [{ note: "Phone" }, { note: "Laptop" }], "note"],
  ["a category", "/categories", () => ({ name: "Pets", type: "expense", color: "#4A9FE3" }), "patch", [{ name: "Phone" }, { name: "Laptop" }], "name"],
  ["a budget", "/budgets", () => ({ categoryId: food._id, month: currentMonth(), amount: 1000 }), "patch", [{ amount: 2000 }, { amount: 3000 }], "amount"],
  ["a wallet", "/wallets", () => ({ name: "Bank", type: "bank", color: "#4A9FE3" }), "patch", [{ name: "Phone" }, { name: "Laptop" }], "name"],
  ["a template", "/templates", () => ({ name: "Coffee", categoryId: food._id, amount: 35000 }), "patch", [{ name: "Phone" }, { name: "Laptop" }], "name"],
  ["a debt", "/debts", () => ({ kind: "borrow", person: "Minh", amount: 1000 }), "patch", [{ person: "Phone" }, { person: "Laptop" }], "person"],
  ["a goal", "/goals", () => GOAL, "put", [{ ...GOAL, name: "Phone" }, { ...GOAL, name: "Laptop" }], "name"],
  ["a rule", "/recurring", RULE, "put", [{ ...RULE, amount: 1000 }, { ...RULE, amount: 2000 }], "amount"],
];

describe.each(KINDS)("%s", (_name, path, fields, method, [phone, laptop], shown) => {
  // The rule is a function above, because its category is only known once the user is there
  const change = (one) => (path === "/recurring" ? { ...RULE(), amount: one.amount } : one);

  it("that was changed in the meantime is not written over: 409 with the newest one", async () => {
    const { _id, version } = await made(path, fields());
    expect(version).toEqual(expect.any(Number));
    const first = await send(method, `${path}/${_id}`, { ...change(phone), version }).expect(200);
    expect(first.body.data.version).toBeGreaterThan(version);

    const second = await send(method, `${path}/${_id}`, { ...change(laptop), version }).expect(409);
    expect(second.body.code).toBe("VERSION_CONFLICT");
    expect(second.body.data).toEqual(first.body.data);

    // With the version it has just seen, the second device may go on
    const after = await send(method, `${path}/${_id}`, { ...change(laptop), version: second.body.data.version }).expect(200);
    expect(after.body.data[shown]).toBe(change(laptop)[shown]);
  });

  it("can still be changed by an older app that names no version", async () => {
    const { _id } = await made(path, fields());
    await send(method, `${path}/${_id}`, change(phone)).expect(200);
    expect((await send(method, `${path}/${_id}`, change(laptop)).expect(200)).body.data[shown]).toBe(change(laptop)[shown]);
  });
});

it("the amount of a debt is in another document, and is not written over either", async () => {
  const { _id, version } = await made("/debts", { kind: "borrow", person: "Minh", amount: 1000 });
  await send("patch", `/debts/${_id}`, { amount: 2000, version }).expect(200);
  const second = await send("patch", `/debts/${_id}`, { amount: 3000, version }).expect(409);
  expect(second.body.data.principal).toBe(2000);

  // Also when it was changed on the page of the transactions
  const items = (await send("get", "/transactions?limit=50").expect(200)).body.data;
  const opening = items.find(({ debt }) => debt?._id === _id);
  await send("patch", `/transactions/${opening._id}`, { amount: 4000 }).expect(200);
  const third = await send("patch", `/debts/${_id}`, { amount: 5000, version: second.body.data.version }).expect(409);
  expect(third.body.data.principal).toBe(4000);
});

it("a version that is no whole number is refused (400)", async () => {
  const { _id } = await made("/transactions", { categoryId: food._id, amount: 45000 });
  for (const version of ["1", -1, 0.5, null]) {
    expect((await send("patch", `/transactions/${_id}`, { note: "x", version }).expect(400)).body.code).toBe("VALIDATION_ERROR");
  }
});

it("one from before versions existed counts as version 0 and gets its first number with its next change", async () => {
  const { _id } = await made("/transactions", { categoryId: food._id, amount: 45000 });
  await mongoose.connection.db.collection("transactions").updateOne({ _id: new mongoose.Types.ObjectId(_id) }, { $unset: { version: "" } });
  const old = (await send("get", `/transactions/${_id}`).expect(200)).body.data;
  const seen = old.version ?? 0;
  const first = await send("patch", `/transactions/${_id}`, { note: "Phone", version: seen }).expect(200);
  expect(first.body.data.version).toBeGreaterThan(seen);
  await send("patch", `/transactions/${_id}`, { note: "Laptop", version: seen }).expect(409);
  await send("patch", `/transactions/${_id}`, { note: "Laptop" }).expect(200);
});

it("two changes that arrive at the same moment with the same version: one is saved, the other one is told", async () => {
  const { _id, version } = await made("/transactions", { categoryId: food._id, amount: 45000 });
  const answers = await Promise.all([1000, 2000, 3000].map((amount) => send("patch", `/transactions/${_id}`, { amount, version })));
  expect(answers.map(({ status }) => status).sort()).toEqual([200, 409, 409]);
});
