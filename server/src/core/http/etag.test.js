import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, auth, commandsOf, findCategory, registerUser } from "../../../tests/helpers.js";

// "Nothing new since you asked": 304, for one small question to the database instead of ten.

let user;
let food;
beforeEach(async () => {
  user = await registerUser();
  food = await findCategory(user.token, "Food");
});
afterEach(() => vi.useRealTimers());

const get = (path, etag, token = user.token) => api().get(`/api${path}`).set(auth(token)).set(etag ? { "If-None-Match": etag } : {});
const spend = () => api().post("/api/transactions").set(auth(user.token)).send({ categoryId: food._id, amount: 45000 }).expect(201);

describe("an answer to a signed-in user", () => {
  it("has an ETag, and is not sent again while nothing changed", async () => {
    const first = await get("/dashboard").expect(200);
    expect(first.headers.etag).toMatch(/^".+"$/);

    const commands = await commandsOf(async () => {
      const again = await get("/dashboard", first.headers.etag).expect(304);
      expect(again.text).toBe("");
      expect(again.headers.etag).toBe(first.headers.etag);
    });
    expect(commands).toEqual(["find accountstates"]);
  });

  it("is a new one after any write of the user, and after nobody else's", async () => {
    const { etag } = (await get("/dashboard")).headers;
    const stranger = await registerUser();
    await api().post("/api/wallets").set(auth(stranger.token)).send({ name: "Bank", type: "bank", color: "#4A9FE3" }).expect(201);
    await get("/dashboard", etag).expect(304);

    await spend();
    const fresh = await get("/dashboard", etag).expect(200);
    expect(fresh.headers.etag).not.toBe(etag);
    expect(fresh.body.data.summary.totalExpense).toBe(45000);
  });

  it("stays the same after a write that was refused", async () => {
    const { etag } = (await get("/wallets")).headers;
    await api().post("/api/wallets").set(auth(user.token)).send({ name: "" }).expect(400);
    await get("/wallets", etag).expect(304);
  });

  it("is a new one on the next day: today is part of the numbers", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-10-31T23:50:00+07:00") });
    const { token } = (await api().post("/api/auth/login").send({ email: user.email, password: user.password }).expect(200)).body.data;
    const { etag } = (await get("/dashboard", undefined, token)).headers;
    vi.setSystemTime(new Date("2026-11-01T00:10:00+07:00"));
    await get("/dashboard", etag, token).expect(200);
  });

  it("is a new one in another language", async () => {
    const { etag } = (await get("/categories")).headers;
    await api().patch("/api/users/me/preferences").set(auth(user.token)).send({ language: "vi" }).expect(200);
    await get("/categories", etag).expect(200);
  });

  it("never matches the ETag of somebody else, who may have written just as often", async () => {
    const stranger = await registerUser();
    const { etag } = (await get("/wallets")).headers;
    await get("/wallets", etag, stranger.token).expect(200);
  });

  it("is not kept by the browser itself, which would still have the amounts after a log out", async () => {
    expect((await get("/dashboard")).headers["cache-control"]).toBe("no-store");
  });
});

describe("the same question at the same moment", () => {
  it("is worked out once, for everybody who asks it", async () => {
    await get("/dashboard"); // the rules of today are looked at, the session is in memory
    const alone = await commandsOf(() => get("/dashboard").expect(200));
    const crowd = await commandsOf(() => Promise.all(Array.from({ length: 8 }, () => get("/dashboard").expect(200))));
    // Each of them asks for the number of the last write, only one for the data
    expect(crowd.filter((command) => command !== "find accountstates").length).toBeLessThan(2 * alone.length);
  });
});
