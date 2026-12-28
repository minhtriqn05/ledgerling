import { createECDH, randomBytes, randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendNotification } from "web-push";
import { change } from "../../core/db/change.ts";
import { openDevices } from "../../core/events/realtime.ts";
import Job from "../../core/jobs/Job.ts";
import { startJobs, stopJobs } from "../../core/jobs/jobs.ts";
import { api, auth, registerUser } from "../../../tests/helpers.js";
import { DEMO_EMAIL } from "../demo/demoAccount.ts";
import { notify } from "../notifications/notify.ts";
import User from "../users/User.ts";
import PushDevice from "./PushDevice.ts";
import PushKey from "./PushKey.ts";
import { forgetPushKeys, pushKeys } from "./pushKeys.ts";
import { MOST_DEVICES } from "./pushService.ts";

// No test ever calls a real push service
vi.mock("web-push", async (load) => ({ ...(await load()), sendNotification: vi.fn() }));
// Which devices are open is known from their sockets (core/events/realtime.test.js)
vi.mock("../../core/events/realtime.ts", async (load) => ({ ...(await load()), openDevices: vi.fn(() => new Set()) }));

const NOON = new Date("2026-12-27T12:00:00+07:00");
beforeEach(async () => {
  await Job.deleteMany();
  vi.useFakeTimers({ toFake: ["Date"], now: NOON });
  sendNotification.mockReset().mockResolvedValue({ statusCode: 201 });
});
afterEach(async () => {
  await stopJobs();
  vi.useRealTimers();
  openDevices.mockReset().mockReturnValue(new Set());
});

const phone = (fields) => {
  const point = createECDH("prime256v1");
  return {
    endpoint: `https://fcm.googleapis.com/fcm/send/${randomUUID()}`,
    keys: { p256dh: point.generateKeys("base64url"), auth: randomBytes(16).toString("base64url") },
    name: "Chrome · Android",
    language: "vi",
    ...fields,
  };
};
const register = (user, device = phone()) => api().put("/api/push/devices").set(auth(user.token)).send(device);
async function withPhone(device) {
  const user = await registerUser();
  return { ...user, id: user.user._id, device: (await register(user, device).expect(200)).body.data._id };
}

// Does what is due in the queue, and answers with the messages that went out
async function sent() {
  startJobs();
  const due = { $or: [{ state: "waiting", runAt: { $lte: new Date() } }, { state: "running" }] };
  await vi.waitFor(async () => expect(await Job.countDocuments(due)).toBe(0), { timeout: 10_000 });
  await stopJobs();
  return sendNotification.mock.calls.splice(0).map(([to, message]) => ({ to: to.endpoint, ...JSON.parse(message) }));
}

const WARNING = {
  type: "budget_warning",
  title: "Budget warning: Food",
  message: "Food has used 82%.",
  link: "/budgets?month=2026-12",
  params: { categoryName: "Ăn uống", month: "2026-12", percent: 82, spent: 1640000, amount: 2000000 },
};
let count = 0;
const warn = (userId, fields) => notify(userId, { ...WARNING, dedupeKey: `test:${(count += 1)}`, ...fields });

describe("the keys of the server", () => {
  it("are made once, and the private one is not in the database as it is", async () => {
    const user = await registerUser();
    const { publicKey } = (await api().get("/api/push/key").set(auth(user.token)).expect(200)).body.data;
    const pair = await pushKeys();
    const kept = await PushKey.find().lean();
    expect(kept).toHaveLength(1);
    expect(kept[0].publicKey).toBe(publicKey);
    expect(JSON.stringify(kept)).not.toContain(pair.privateKey);
    forgetPushKeys();
    expect(await pushKeys()).toEqual(pair);
  });

  it("are made again when JWT_SECRET is another one, and the devices that knew the old pair are forgotten", async () => {
    const { publicKey } = await pushKeys();
    const user = await withPhone();
    forgetPushKeys();
    await PushKey.updateOne({}, { privateKey: "sealed with another secret" });
    expect((await pushKeys()).publicKey).not.toBe(publicKey);
    expect(await PushDevice.countDocuments({ userId: user.id })).toBe(0);
  });
});

describe("the devices of a user", () => {
  it("are asked for a token (401), and the shared demo account has none (403)", async () => {
    expect((await api().get("/api/push/key")).status).toBe(401);
    expect((await api().put("/api/push/devices").send(phone())).status).toBe(401);
    const demo = await registerUser({ email: DEMO_EMAIL });
    expect((await register(demo)).body.code).toBe("DEMO_READ_ONLY");
  });

  it("only have addresses of the known push services", async () => {
    const user = await registerUser();
    const good = [
      "https://fcm.googleapis.com/fcm/send/a", "https://updates.push.services.mozilla.com/wpush/v2/a",
      "https://hk2.notify.windows.com/w/?token=a", "https://web.push.apple.com/a",
    ];
    for (const endpoint of good) expect((await register(user, phone({ endpoint }))).status, endpoint).toBe(200);
    const bad = [
      "http://fcm.googleapis.com/a", "https://fcm.googleapis.com.example.com/a", "https://example.com/fcm.googleapis.com", "https://127.0.0.1/a",
      "https://notfcm.googleapis.com/a", "https://fcm.googleapis.com:8443/a", `https://${"me:you"}@fcm.googleapis.com/a`, "https://push.apple.com.evil.test/", "nothing", "",
    ];
    for (const endpoint of bad) {
      const res = await register(user, phone({ endpoint }));
      expect([endpoint, res.status, res.body.code]).toEqual([endpoint, 400, "PUSH_ADDRESS_INVALID"]);
    }
    expect((await register(user, phone({ keys: { p256dh: "short", auth: "short" } }))).body.code).toBe("VALIDATION_ERROR");
    expect((await register(user, phone({ language: "tlh" }))).body.code).toBe("VALIDATION_ERROR");
  });

  it("are the same one when the app is opened again, and move to whoever signs in on them", async () => {
    const device = phone();
    const [first, second] = [await registerUser(), await registerUser()];
    const { _id } = (await register(first, device)).body.data;
    expect((await register(first, { ...device, language: "en" })).body.data._id).toBe(_id);
    expect((await register(second, device)).body.data._id).toBe(_id);
    expect(await PushDevice.countDocuments({ userId: first.user._id })).toBe(0);
    expect(await PushDevice.countDocuments({ userId: second.user._id })).toBe(1);
  });

  it(`are at most ${MOST_DEVICES}: a new one takes the place of the one that was not used for the longest time`, async () => {
    const user = await withPhone();
    for (let i = 0; i < MOST_DEVICES; i += 1) {
      vi.setSystemTime(NOON.getTime() + (i + 1) * 1000);
      await register(user).expect(200);
    }
    expect(await PushDevice.countDocuments({ userId: user.id })).toBe(MOST_DEVICES);
    expect(await PushDevice.exists({ _id: user.device })).toBeNull();
  });

  it("belong to their user: for anybody else they are not there (404)", async () => {
    const user = await withPhone();
    const stranger = await registerUser();
    expect((await api().delete(`/api/push/devices/${user.device}`).set(auth(stranger.token))).body.code).toBe("DEVICE_NOT_FOUND");
    expect((await api().post(`/api/push/devices/${user.device}/test`).set(auth(stranger.token))).status).toBe(404);
    expect((await api().delete("/api/push/devices/nothing").set(auth(user.token))).status).toBe(404);
    expect((await api().delete(`/api/push/devices/${user.device}`).set(auth(user.token))).status).toBe(200);
    expect(await PushDevice.exists({ _id: user.device })).toBeNull();
  });
});

describe("a notification", () => {
  it("goes out to every device, in the language of each", async () => {
    const user = await withPhone();
    await register(user, phone({ language: "en" })).expect(200);
    const { id } = await warn(user.id);
    const messages = await sent();
    expect(messages).toHaveLength(2);
    expect(messages[0]).toMatchObject({
      title: "Ăn uống đã dùng 82% hạn mức",
      body: "Đã chi 1.640.000đ trên 2.000.000đ của tháng 12 năm 2026.",
      link: "/budgets?month=2026-12",
      tag: id,
    });
    expect(messages[1].body).toBe("1,640,000\u00a0₫ spent of 2,000,000\u00a0₫ for December 2026.");
  });

  it("is sent as it was written when an admin wrote it", async () => {
    const user = await withPhone();
    await warn(user.id, { type: "announcement", title: "Tối nay bảo trì", message: "Từ 23 giờ.", params: undefined });
    expect(await sent()).toMatchObject([{ title: "Tối nay bảo trì", body: "Từ 23 giờ." }]);
  });

  it("waits until 7:00 when it comes at night, unless the quiet hours are off", async () => {
    vi.setSystemTime(new Date("2026-12-27T22:30:00+07:00"));
    const [quiet, awake] = [await withPhone(), await withPhone()];
    await User.updateOne({ _id: awake.id }, { "preferences.notifications.quiet": false });
    await warn(quiet.id);
    await warn(awake.id);
    expect(await sent()).toHaveLength(1);
    vi.setSystemTime(new Date("2026-12-28T06:59:00+07:00"));
    expect(await sent()).toHaveLength(0);
    vi.setSystemTime(new Date("2026-12-28T07:00:00+07:00"));
    expect(await sent()).toHaveLength(1);
  });

  it("is left out when the server only wakes up more than three hours later, and when it was read in the meantime", async () => {
    const user = await withPhone();
    await warn(user.id);
    vi.setSystemTime(NOON.getTime() + 3 * 60 * 60 * 1000 + 1);
    expect(await sent()).toHaveLength(0);
    await warn(user.id);
    await api().patch("/api/notifications/read-all").set(auth(user.token)).expect(200);
    expect(await sent()).toHaveLength(0);
  });

  it("does not go to a device on which the app is open", async () => {
    const user = await withPhone();
    const closed = phone();
    await register(user, closed).expect(200);
    openDevices.mockReturnValue(new Set([user.device]));
    await warn(user.id);
    expect((await sent()).map(({ to }) => to)).toEqual([closed.endpoint]);
    expect(openDevices).toHaveBeenCalledWith(user.id);
  });

  it("is never the reason why something is not saved", async () => {
    const user = await withPhone();
    sendNotification.mockRejectedValue(Object.assign(new Error("no connection"), { statusCode: 500 }));
    await change(user.id, () => warn(user.id));
    startJobs();
    await vi.waitFor(async () => expect(await Job.findOne({ type: "push" }).lean()).toMatchObject({ state: "waiting", tries: 1 }), { timeout: 10_000 });
    await stopJobs();
    // The service is back, and only this device is tried again
    sendNotification.mockReset().mockResolvedValue({ statusCode: 201 });
    vi.setSystemTime(NOON.getTime() + 60 * 1000);
    expect(await sent()).toHaveLength(1);
  });
});

describe("a device that is gone", () => {
  it.each([404, 410])("is forgotten when its service answers %i", async (statusCode) => {
    const user = await withPhone();
    sendNotification.mockRejectedValue(Object.assign(new Error("gone"), { statusCode }));
    await warn(user.id);
    await sent();
    expect(await PushDevice.exists({ _id: user.device })).toBeNull();
  });

  it("stays when a service refuses one message", async () => {
    const user = await withPhone();
    sendNotification.mockRejectedValue(Object.assign(new Error("too large"), { statusCode: 413 }));
    await warn(user.id);
    await sent();
    expect(await PushDevice.exists({ _id: user.device })).not.toBeNull();
  });

  it("gets nothing after the user has logged out of all devices", async () => {
    const user = await withPhone();
    const { token } = (await api().post("/api/auth/logout-all").set(auth(user.token)).expect(200)).body.data;
    const kept = phone();
    await register({ token }, kept).expect(200);
    await warn(user.id);
    expect((await sent()).map(({ to }) => to)).toEqual([kept.endpoint]);
    expect(await PushDevice.countDocuments({ userId: user.id })).toBe(1);
  });

  it("goes with its account", async () => {
    const user = await withPhone();
    await api().delete("/api/users/me").set(auth(user.token)).send({ password: user.password }).expect(200);
    expect(await PushDevice.countDocuments({ userId: user.id })).toBe(0);
  });
});

describe("trying it out", () => {
  it("sends a real message to that one device, once for several presses", async () => {
    const user = await withPhone();
    await register(user).expect(200);
    const press = () => api().post(`/api/push/devices/${user.device}/test`).set(auth(user.token)).expect(200);
    await press();
    await press();
    expect(await sent()).toMatchObject([{ title: "Thông báo nổi đã chạy", link: "/notifications", tag: "test" }]);
    await press();
    expect(await sent()).toHaveLength(0);
    vi.setSystemTime(NOON.getTime() + 6000);
    await press();
    expect(await sent()).toHaveLength(1);
  });
});
