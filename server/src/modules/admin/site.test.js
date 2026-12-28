import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { api, auth, findCategory, registerUser } from "../../../tests/helpers.js";
import Job from "../../core/jobs/Job.ts";
import { startJobs, stopJobs } from "../../core/jobs/jobs.ts";
import { DEMO_EMAIL } from "../demo/demoAccount.ts";
import { seedDemo } from "../demo/demoSeed.ts";
import Notification from "../notifications/Notification.ts";
import Transaction from "../transactions/Transaction.ts";
import User from "../users/User.ts";
import AdminLog from "./AdminLog.ts";
import * as storage from "./storage.ts";

// What an admin does for everybody: new people in or not, a message to all, the demo as it was at first, room in the database

let owner;
const send = (method, path, body) => api()[method](`/api/admin${path}`).set(auth(owner.token)).send(body);
const site = async () => (await send("get", "/site")).body.data;
const register = () => api().post("/api/auth/register").send({ name: "New", email: `new-${Math.random()}@example.com`, password: "secret123" });
const PATIENCE = { timeout: 20_000 };
const jobsAreDone = () => vi.waitFor(async () => expect(await Job.countDocuments({ state: { $ne: "done" } })).toBe(0), PATIENCE);

beforeAll(async () => {
  owner = await registerUser();
  await User.updateOne({ _id: owner.user._id }, { role: "admin" });
});
beforeEach(() => AdminLog.deleteMany());
afterEach(async () => {
  vi.restoreAllMocks();
  await stopJobs();
});

describe("new accounts", () => {
  it("are refused while the site is closed, and everybody else goes on", async () => {
    const user = await registerUser();
    expect((await site()).registrationOpen).toBe(true);
    expect((await send("patch", "/site", { registrationOpen: false })).body.data.registrationOpen).toBe(false);

    const refused = await register();
    expect(refused.status).toBe(403);
    expect(refused.body).toEqual({ success: false, message: "New accounts are not accepted at the moment", code: "REGISTRATION_CLOSED" });
    expect((await api().post("/api/auth/login").send(user)).status).toBe(200);

    await send("patch", "/site", { registrationOpen: true });
    expect((await register()).status).toBe(201);
    expect((await AdminLog.find().sort({ _id: 1 })).map(({ action }) => action)).toEqual(["closed", "opened"]);
  });

  it.each([{}, { registrationOpen: "no" }])("answers 400 to %j", async (body) => {
    expect((await send("patch", "/site", body)).status).toBe(400);
    expect((await site()).registrationOpen).toBe(true);
  });
});

describe("the room in the database", () => {
  it("is shown as a part of the 500 MB that are free", async () => {
    const { storage: room } = await site();
    expect(room.used).toBeGreaterThan(0);
    expect(room).toEqual({ used: room.used, limit: 500_000_000, percent: Math.round(room.used / 5_000_000), full: false });
  });

  it("is kept for those who are here already, from 80 percent on", async () => {
    const user = await registerUser();
    storage.sizes.clear();
    vi.spyOn(storage.database, "size").mockResolvedValue(400_000_000);
    try {
      expect((await site()).storage).toMatchObject({ percent: 80, full: true });
      const refused = await register();
      expect(refused.status).toBe(403);
      expect(refused.body.code).toBe("STORAGE_FULL");
      const food = await findCategory(user.token, "Food");
      expect((await api().post("/api/transactions").set(auth(user.token)).send({ categoryId: food._id, amount: 1000 })).status).toBe(201);
    } finally {
      storage.sizes.clear();
    }
  });
});

describe("a message to everybody", () => {
  const NEWS = { title: "Có gì mới", text: "Sổ của bạn giờ cất thành một file được." };

  it("reaches everybody who can open the app, once, and also those who have every switch off", async () => {
    await seedDemo({ password: "demo-secret" });
    const quiet = await registerUser();
    await api().patch("/api/users/me/preferences").set(auth(quiet.token)).send({ notifications: { budget: false, goals: false, recurring: false, weekly: false } }).expect(200);
    const locked = await registerUser();
    await User.updateOne({ _id: locked.user._id }, { status: "disabled" });
    const { people } = await site();

    startJobs();
    const res = await send("post", "/announcements", NEWS);
    expect(res.status).toBe(202);
    expect(res.body.data.announcementsLeft).toBe(2);
    await jobsAreDone();

    const messages = await Notification.find({ type: "announcement" }).lean();
    expect(messages).toHaveLength(people);
    expect(new Set(messages.map(({ userId }) => String(userId))).size).toBe(people);
    expect(messages[0]).toMatchObject({ title: NEWS.title, message: NEWS.text });
    const got = messages.map(({ userId }) => String(userId));
    expect(got).toContain(quiet.user._id);
    expect(got).not.toContain(locked.user._id);
    expect(got).not.toContain(String((await User.findOne({ email: DEMO_EMAIL }))._id));

    const seen = (await api().get("/api/notifications").set(auth(quiet.token))).body.data;
    expect(seen[0]).toMatchObject({ type: "announcement", title: NEWS.title, message: NEWS.text });
  });

  it("is sent three times a day at most", async () => {
    for (let i = 0; i < 3; i += 1) expect((await send("post", "/announcements", NEWS)).status).toBe(202);
    const fourth = await send("post", "/announcements", NEWS);
    expect(fourth.status).toBe(429);
    expect(fourth.body.code).toBe("ANNOUNCEMENT_LIMIT");
    expect((await site()).announcementsLeft).toBe(0);
  });

  it.each([{ title: "", text: "x" }, { title: "x", text: " " }, { title: "x".repeat(61), text: "x" }, { title: "x", text: "x".repeat(241) }, {}])("answers 400 to %j", async (body) => {
    expect((await send("post", "/announcements", body)).status).toBe(400);
    expect(await AdminLog.countDocuments()).toBe(0);
  });
});

describe("the demo", () => {
  it("is made as it was at first, and its visitors stay signed in", async () => {
    await seedDemo({ password: "demo-secret" });
    const demo = (await api().post("/api/auth/demo")).body.data;
    const before = await Transaction.countDocuments({ userId: demo.user._id });
    const first = (await api().get("/api/transactions").set(auth(demo.token))).body.data[0];
    await api().delete(`/api/transactions/${first._id}`).set(auth(demo.token));

    startJobs();
    expect((await send("post", "/demo")).status).toBe(202);
    await jobsAreDone();
    expect(await Transaction.countDocuments({ userId: demo.user._id })).toBe(before);
    expect((await api().get("/api/auth/me").set(auth(demo.token))).status).toBe(200);
    expect((await api().post("/api/auth/login").send({ email: DEMO_EMAIL, password: "demo-secret" })).status).toBe(200);
  });
});
