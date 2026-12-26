import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import User from "../modules/users/User.ts";
import { signToken } from "./auth/tokens.ts";
import { change } from "./db/change.ts";
import { EVERYTHING, say } from "./events/events.ts";
import { createMemory } from "./memory.ts";
import { api, auth, commandsOf, findCategory, registerUser } from "../../tests/helpers.js";

// What the server remembers between two requests must never be older than what a user may notice: every change of an
// account or of a rule empties it at once.

const me = (token) => api().get("/api/tags").set(auth(token));

describe("createMemory", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("asks once, also for questions at the same moment, and again when the time is over", async () => {
    const load = vi.fn(async () => "answer");
    const memory = createMemory(1000);
    expect(await Promise.all([memory.get("a", load), memory.get("a", load)])).toEqual(["answer", "answer"]);
    vi.advanceTimersByTime(999);
    await memory.get("a", load);
    expect(load).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);
    await memory.get("a", load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("keeps the answers of different keys apart, and forgets one or all of them", async () => {
    const memory = createMemory(1000);
    const load = vi.fn(async () => "new");
    await memory.get("a", async () => "a");
    await memory.get("b", async () => "b");
    expect(await memory.get("a", load)).toBe("a");

    memory.forget("a");
    expect(await memory.get("a", load)).toBe("new");
    expect(await memory.get("b", load)).toBe("b");

    memory.clear();
    expect(await memory.get("b", load)).toBe("new");
  });

  it("does not keep a failure", async () => {
    const memory = createMemory(1000);
    await expect(memory.get("a", async () => Promise.reject(new Error("no connection")))).rejects.toThrow("no connection");
    expect(await memory.get("a", async () => "fine")).toBe("fine");
  });
});

describe("who a token belongs to", () => {
  let user;
  beforeEach(async () => {
    user = await registerUser();
    await me(user.token).expect(200);
  });

  const asksForTheUser = async () => (await commandsOf(() => me(user.token))).includes("find users");

  it("is read from the database once for many requests", async () => {
    expect(await asksForTheUser()).toBe(false);
  });

  const id = () => user.user._id;
  it.each([
    ["save()", async () => (await User.findById(id())).set({ name: "New name" }).save()],
    ["updateOne()", () => User.updateOne({ _id: id() }, { name: "New name" })],
    ["findByIdAndUpdate()", () => User.findByIdAndUpdate(id(), { name: "New name" })],
    ["an update by email", () => User.updateOne({ email: user.email }, { name: "New name" })],
    ["updateMany()", () => User.updateMany({}, { name: "New name" })],
    ["deleteOne() of the document", async () => (await User.findById(id())).deleteOne()],
    ["deleteOne()", () => User.deleteOne({ _id: id() })],
    ["findByIdAndDelete()", () => User.findByIdAndDelete(id())],
  ])("is read again after %s", async (_name, change) => {
    await change();
    expect(await asksForTheUser()).toBe(true);
  });

  it("stops an old token at once when the version changes, and a disabled or deleted account", async () => {
    await User.updateOne({ _id: id() }, { $inc: { tokenVersion: 1 } });
    await me(user.token).expect(401);

    const disabled = await registerUser();
    await me(disabled.token).expect(200);
    await User.updateOne({ _id: disabled.user._id }, { status: "disabled" });
    await me(disabled.token).expect(401);

    const deleted = await registerUser();
    await me(deleted.token).expect(200);
    await User.deleteOne({ _id: deleted.user._id });
    await me(deleted.token).expect(401);
  });
});

describe("a role that scripts/make-admin.js changes", () => {
  it("applies after the next login: the script is another process, so nothing empties the memory here", async () => {
    const user = await registerUser();
    await me(user.token).expect(200);
    // The driver itself, without the hooks of the model
    await User.collection.updateOne({ email: user.email }, { $set: { role: "admin" } });

    const { email, password } = user;
    const { token } = (await api().post("/api/auth/login").send({ email, password }).expect(200)).body.data;
    await api().get("/api/admin/stats").set(auth(token)).expect(200);
  });
});

describe("the recurring rules that are due", () => {
  let user;
  let food;
  let rule;
  beforeEach(async () => {
    user = await registerUser();
    food = await findCategory(user.token, "Food");
    rule = (await send("post", "/api/recurring", newRule()).expect(201)).body.data;
    await list();
  });
  afterEach(() => vi.useRealTimers());

  const list = () => api().get("/api/transactions").set(auth(user.token)).expect(200);
  const looksAtTheRules = async () => (await commandsOf(list)).includes("find recurringrules");
  const send = (method, path, body) => api()[method](path).set(auth(user.token)).send(body);
  const newRule = () => ({ categoryId: food._id, amount: 45000, frequency: "weekly", startDate: "2099-01-01" });

  it("are looked at once a day, not in every request", async () => {
    expect(await looksAtTheRules()).toBe(false);
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 24 * 60 * 60 * 1000 });
    user.token = signToken(user.user); // the old one has expired by tomorrow
    expect(await looksAtTheRules()).toBe(true);
    expect(await looksAtTheRules()).toBe(false);
  });

  it.each([
    ["added", () => send("post", "/api/recurring", newRule()).expect(201)],
    ["changed", () => send("patch", `/api/recurring/${rule._id}/toggle`).expect(200)],
    ["deleted", () => send("delete", `/api/recurring/${rule._id}`).expect(200)],
    ["made with a whole new account (the demo)", () => change(user.user._id, async () => say("changed", { resources: [EVERYTHING] }))],
  ])("are looked at again after one was %s", async (_name, change) => {
    await change();
    expect(await looksAtTheRules()).toBe(true);
  });

  it("make their transactions in the first request after a rule was added", async () => {
    const today = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const rule = { categoryId: food._id, amount: 45000, frequency: "monthly", startDate: today };
    await api().post("/api/recurring").set(auth(user.token)).send(rule).expect(201);
    expect((await list()).body.data).toMatchObject([{ amount: 45000 }]);
    expect((await list()).body.data).toHaveLength(1);
  });
});

describe("what a write says it changed", () => {
  let user;
  beforeEach(async () => {
    user = await registerUser();
  });

  it.each([
    ["/api/categories", { name: "Books", type: "expense", color: "#F07D62" }, "categories"],
    ["/api/goals", { name: "Trip", targetAmount: 5000000, color: "#F07D62" }, "goals,transactions"],
    ["/api/debts", { kind: "borrow", person: "Minh", amount: 500000 }, "debts,transactions"],
  ])("is in the X-Changed header (POST %s)", async (path, body, resources) => {
    const res = await api().post(path).set(auth(user.token)).set("Origin", "http://localhost:5173").send(body).expect(201);
    expect(res.headers["x-changed"]).toBe(resources);
    // A browser hides every other header from the app
    expect(res.headers["access-control-expose-headers"]).toContain("X-Changed");
  });

  it("is not there for a write that was refused: it changed nothing", async () => {
    const refused = await api().post("/api/budgets").set(auth(user.token)).send({}).expect(400);
    const stranger = await api().post("/api/budgets").send({}).expect(401);
    const unknown = await api().post("/api/budgets/nothing/here").set(auth(user.token)).send({}).expect(404);
    for (const { headers } of [refused, stranger, unknown]) expect(headers).not.toHaveProperty("x-changed");
  });

  it("is not there for a request that only reads", async () => {
    expect((await api().get("/api/categories").set(auth(user.token))).headers).not.toHaveProperty("x-changed");
  });
});
