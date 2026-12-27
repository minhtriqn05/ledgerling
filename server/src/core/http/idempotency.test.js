import { beforeEach, describe, expect, it } from "vitest";
import Transaction from "../../modules/transactions/Transaction.ts";
import KeptAnswer from "./KeptAnswer.ts";
import { api, auth, findCategory, registerUser } from "../../../tests/helpers.js";

// A phone in a lift sends a transaction, never gets the answer, and sends it again. It must be saved once.

let user;
let lunch;
beforeEach(async () => {
  user = await registerUser();
  lunch = { categoryId: (await findCategory(user.token, "Food"))._id, amount: 45000, note: "Lunch" };
});

const send = (body = lunch, key = "lunch-0001", token = user.token) =>
  api().post("/api/transactions").set(auth(token)).set("Idempotency-Key", key).send(body);
const saved = () => Transaction.countDocuments({ userId: user.user._id });

describe("the same request sent twice", () => {
  it("is saved once, and gets its first answer again", async () => {
    const first = await send().expect(201);
    const again = await send().expect(201);
    expect(again.body).toEqual(first.body);
    expect(first.headers).not.toHaveProperty("idempotent-replayed");
    expect(again.headers["idempotent-replayed"]).toBe("true");
    expect(await saved()).toBe(1);
  });

  it("is saved once when both arrive at the same moment", async () => {
    const answers = await Promise.all(Array.from({ length: 5 }, () => send()));
    expect(answers.map(({ status }) => status)).toEqual([201, 201, 201, 201, 201]);
    expect(new Set(answers.map(({ body }) => body.data._id)).size).toBe(1);
    expect(await saved()).toBe(1);
  });

  it("tells nobody twice: only the first one changed something", async () => {
    expect((await send()).headers["x-changed"]).toBe("transactions");
    expect((await send()).headers).not.toHaveProperty("x-changed");
  });

  it("may be tried again under its key after it was refused: nothing was saved, so nothing is remembered", async () => {
    await send({ ...lunch, amount: 0 }).expect(400);
    await send().expect(201);
    expect(await saved()).toBe(1);
  });
});

describe("a key", () => {
  it("belongs to one request: another one under it is refused (409)", async () => {
    await send().expect(201);
    const other = await send({ ...lunch, amount: 50000 }).expect(409);
    expect(other.body.code).toBe("IDEMPOTENCY_KEY_REUSED");
    const elsewhere = await api().post("/api/templates").set(auth(user.token)).set("Idempotency-Key", "lunch-0001").send({ ...lunch, name: "Lunch" });
    expect(elsewhere.body.code).toBe("IDEMPOTENCY_KEY_REUSED");
    expect(await saved()).toBe(1);
  });

  it("belongs to one user: somebody else may have the same one, and never sees the answer of the first", async () => {
    await send().expect(201);
    const stranger = await registerUser();
    const own = { ...lunch, categoryId: (await findCategory(stranger.token, "Food"))._id };
    const res = await send(own, "lunch-0001", stranger.token).expect(201);
    expect(res.headers).not.toHaveProperty("idempotent-replayed");
    expect(await Transaction.countDocuments({ userId: stranger.user._id })).toBe(1);
  });

  it.each([["too short", "lunch"], ["with other signs", "lunch 0001!"], ["too long", "x".repeat(101)]])("is refused when it is %s (400)", async (_name, key) => {
    expect((await send(lunch, key).expect(400)).body.code).toBe("IDEMPOTENCY_KEY_INVALID");
    expect(await saved()).toBe(0);
  });

  it("keeps no token: the answer of a log out everywhere is not remembered", async () => {
    const user = await registerUser();
    const res = await api().post("/api/auth/logout-all").set(auth(user.token)).set("Idempotency-Key", "log-out-everywhere").expect(200);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(await KeptAnswer.countDocuments({ key: "log-out-everywhere" })).toBe(0);
  });

  it("is not needed: without one every request is a new one", async () => {
    for (let i = 0; i < 2; i += 1) await api().post("/api/transactions").set(auth(user.token)).send(lunch).expect(201);
    expect(await saved()).toBe(2);
  });

  it("is forgotten after a day, by the database itself", async () => {
    const indexes = await KeptAnswer.collection.indexes();
    expect(indexes.find(({ key }) => key.at)?.expireAfterSeconds).toBe(24 * 60 * 60);
  });
});
