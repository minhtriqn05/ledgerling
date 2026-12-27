import mongoose from "mongoose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, auth, findCategory, registerUser } from "../../../tests/helpers.js";
import { LONGEST_QUESTION_MS } from "../db/connect.ts";
import { log } from "../log.ts";
import Wallet from "../../modules/wallets/Wallet.ts";
import { countCommands } from "./requestLog.ts";

const { MongoNetworkError } = mongoose.mongo;
const lines = { info: [], warn: [], error: [] };
beforeEach(() => {
  for (const level of Object.keys(lines)) {
    lines[level] = [];
    vi.spyOn(log, level).mockImplementation((line, message) => lines[level].push({ ...line, message }));
  }
});
afterEach(() => vi.restoreAllMocks());

describe("the log of a request", () => {
  it("says which route, how long and how many commands, and nothing that is private", async () => {
    countCommands(mongoose.connection.getClient());
    const { token, email } = await registerUser();
    const { _id: categoryId } = await findCategory(token, "Food");
    lines.info = [];
    const made = await api().post("/api/transactions").set(auth(token)).send({ categoryId, amount: 123456, note: "Lunch with Lan" });
    const { _id: id } = made.body.data;
    await api().get(`/api/transactions/${id}`).set(auth(token));
    await api().get("/api/transactions?q=Lan").set(auth(token));

    expect(lines.info.map(({ method, route, status }) => `${method} ${route} ${status}`)).toEqual([
      "POST /api/transactions 201", "GET /api/transactions/:id 200", "GET /api/transactions 200",
    ]);
    const [line] = lines.info;
    expect(line).toEqual({ requestId: made.headers["x-request-id"], method: "POST", route: "/api/transactions", status: 201, ms: expect.any(Number), commands: expect.any(Number), sent: true, message: "request" });
    expect(line.commands).toBeGreaterThan(3);
    for (const secret of ["Lan", "123456", token, email, id, categoryId]) expect(JSON.stringify(lines)).not.toContain(secret);
  });

  it("calls an address that does not exist by no name: it may hold anything", async () => {
    await api().get("/api/password-of-minh");
    expect(lines.info[0]).toMatchObject({ route: "(none)", status: 404 });
    expect(JSON.stringify(lines)).not.toContain("minh");
  });

  it("marks a slow one", async () => {
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => (now += 1500));
    await api().get("/api/health");
    expect(lines.warn[0]).toMatchObject({ route: "/api/health", ms: 1500, message: "slow request" });
  });
});

describe("while the database is away", () => {
  const goneAway = () => vi.spyOn(mongoose.Query.prototype, "exec").mockRejectedValue(new MongoNetworkError("connection 7 to 10.0.0.1:27017 closed"));

  it("a request is told so, with the time to wait before the next try, and the log has the reason", async () => {
    const { token } = await registerUser();
    goneAway();
    const res = await api().get("/api/wallets").set(auth(token)).expect(503);
    expect(res.body).toEqual({ success: false, code: "DATABASE_UNAVAILABLE", message: "The database is not available right now, please try again" });
    expect(res.headers["retry-after"]).toBe("5");
    expect(res.headers.etag).toBeUndefined();
    expect(lines.error.find(({ err }) => err)).toMatchObject({ requestId: res.headers["x-request-id"], err: expect.any(MongoNetworkError) });
  });

  it("the server is alive but not ready", async () => {
    await api().get("/api/ready").expect(200, { success: true, data: { database: "ready" } });
    Object.defineProperty(mongoose.connection, "readyState", { get: () => mongoose.ConnectionStates.disconnected, configurable: true });
    const res = await api().get("/api/ready");
    delete mongoose.connection.readyState;
    expect([res.status, res.body.code]).toEqual([503, "DATABASE_UNAVAILABLE"]);
    vi.spyOn(mongoose.connection.db, "admin").mockReturnValue({ ping: () => Promise.reject(new MongoNetworkError("gone")) });
    expect((await api().get("/api/ready").expect(503)).headers["retry-after"]).toBe("5");
    await api().get("/api/health").expect(200);
  });

});

describe("the time that a question to the database may take", () => {
  afterEach(() => mongoose.set("maxTimeMS", LONGEST_QUESTION_MS));

  it("is limited for every one of them", async () => {
    const { token } = await registerUser();
    const limits = [];
    const listen = ({ command, commandName }) => ["find", "aggregate"].includes(commandName) && limits.push(command.maxTimeMS);
    mongoose.connection.getClient().on("commandStarted", listen);
    for (const path of ["dashboard", "transactions", "budgets", "notifications"]) await api().get(`/api/${path}`).set(auth(token)).expect(200);
    mongoose.connection.getClient().off("commandStarted", listen);
    expect(limits.length).toBeGreaterThan(10);
    expect(new Set(limits)).toEqual(new Set([LONGEST_QUESTION_MS]));
  });

  it("is over at some point: the database stops, and the request is told to come back later", async () => {
    const { token } = await registerUser();
    await api().get("/api/wallets").set(auth(token)).expect(200);
    const find = Wallet.find.bind(Wallet);
    vi.spyOn(Wallet, "find").mockImplementation((own) => find({ ...own, $where: "const end = Date.now() + 5000; while (Date.now() < end); return true" }));
    mongoose.set("maxTimeMS", 200);
    const started = performance.now();
    const res = await api().get("/api/wallets").set(auth(token));
    expect([res.status, res.body.code]).toEqual([503, "DATABASE_UNAVAILABLE"]);
    expect(performance.now() - started).toBeLessThan(3000);
  });
});
