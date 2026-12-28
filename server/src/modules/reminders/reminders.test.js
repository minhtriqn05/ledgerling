import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, auth, findCategory, fundCash, registerUser } from "../../../tests/helpers.js";
import Notification from "../notifications/Notification.ts";
import PushDevice from "../push/PushDevice.ts";
import Transaction from "../transactions/Transaction.ts";
import User from "../users/User.ts";
import { remind, startReminders, stopReminders } from "./reminders.ts";

// What the app says by itself, with a clock that is moved from hour to hour

const at = (day, time) => new Date(`${day}T${time}:00+07:00`);
const SUNDAY = "2026-12-27";

beforeEach(async () => {
  // Nobody of the test before is left who could be reminded of something
  await Promise.all([User.deleteMany(), PushDevice.deleteMany(), Notification.deleteMany()]);
  vi.useFakeTimers({ toFake: ["Date"], now: at(SUNDAY, "06:00") });
});
afterEach(async () => {
  await stopReminders();
  vi.useRealTimers();
});

const goTo = (day, time) => vi.setSystemTime(at(day, time));
// Twice: looking again never says anything again
async function look(day, time) {
  goTo(day, time);
  await remind();
  await remind();
}
const told = async ({ user }, type) => (await Notification.find({ userId: user._id, type }).sort({ createdAt: 1 }).lean()).map(({ params, link }) => ({ ...params, link }));
const send = (user, method, path, body) => api()[method](`/api${path}`).set(auth(user.token)).send(body);
const choose = (user, notifications) => send(user, "patch", "/users/me/preferences", { notifications }).expect(200);
let devices = 0;
const withPhone = async () => {
  const user = await registerUser();
  await api().get("/api/auth/me").set(auth(user.token)).expect(200); // the app is opened
  await PushDevice.create({ userId: user.user._id, endpoint: `https://fcm.googleapis.com/${(devices += 1)}`, keys: { p256dh: "a", auth: "b" }, language: "vi", session: 0 });
  return user;
};
const spend = async (user, fields) => send(user, "post", "/transactions", { categoryId: (await findCategory(user.token, "Food"))._id, amount: 50000, ...fields }).expect(201);

describe("in the evening, when nothing was written down", () => {
  it("asks at the hour that was chosen, 21:00 when nothing was", async () => {
    const [usual, early] = [await withPhone(), await withPhone()];
    await choose(early, { entryHour: 19 });
    await look(SUNDAY, "18:59");
    expect(await told(early, "entry_reminder")).toHaveLength(0);
    await look(SUNDAY, "19:00");
    expect(await told(early, "entry_reminder")).toEqual([{ link: "/?quickAdd=1" }]);
    expect(await told(usual, "entry_reminder")).toHaveLength(0);
    await look(SUNDAY, "21:40");
    expect(await told(usual, "entry_reminder")).toHaveLength(1);
    expect(await told(early, "entry_reminder")).toHaveLength(1);
  });

  it("counts an account from before there was a choice as 21:00", async () => {
    const user = await withPhone();
    await User.collection.updateOne({ email: user.email }, { $unset: { "preferences.notifications": "" } });
    await look(SUNDAY, "21:00");
    expect(await told(user, "entry_reminder")).toHaveLength(1);
  });

  it("says nothing to somebody who has written something, has switched it off, or has no device that would show it", async () => {
    const [today, yesterday, off, nowhere] = [await withPhone(), await withPhone(), await withPhone(), await registerUser()];
    await spend(today);
    await spend(yesterday, { date: "2026-12-26" }); // of yesterday, but written down today
    await choose(off, { entries: false });
    await look(SUNDAY, "21:00");
    for (const user of [today, yesterday, off, nowhere]) expect(await told(user, "entry_reminder")).toHaveLength(0);
  });

  it("does not take what a recurring rule wrote for something that was written down", async () => {
    const user = await withPhone();
    await spend(user);
    await Transaction.collection.updateMany({}, { $set: { recurringRuleId: (await Transaction.findOne())._id } });
    await look(SUNDAY, "21:00");
    expect(await told(user, "entry_reminder")).toHaveLength(1);
  });

  it("gives up after three evenings on which nobody opened the app", async () => {
    const user = await withPhone(); // opened on the 27th
    for (const day of ["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"]) await look(day, "21:00");
    expect(await told(user, "entry_reminder")).toHaveLength(4);
  });
});

describe("a server that slept", () => {
  it("does not say what is more than three hours late, and says nothing after 22:00", async () => {
    const user = await withPhone();
    await choose(user, { entryHour: 19 });
    await look(SUNDAY, "22:00");
    expect(await told(user, "entry_reminder")).toHaveLength(0);
    await fundCash(user.token);
    await send(user, "post", "/debts", { kind: "borrow", person: "Anh Nam", amount: 3000000, dueDate: "2026-12-31" }).expect(201);
    await look("2026-12-28", "10:00");
    expect(await told(user, "debt_due")).toHaveLength(0);
  });

  it("looks as soon as it is awake", async () => {
    const user = await withPhone();
    goTo(SUNDAY, "21:10");
    startReminders();
    await stopReminders();
    expect(await told(user, "entry_reminder")).toHaveLength(1);
  });
});

describe("a debt", () => {
  const borrow = (user, fields) => send(user, "post", "/debts", { kind: "borrow", person: "Anh Nam", amount: 3000000, date: "2026-12-20", ...fields }).expect(201);

  it("is said three days before it is due and on the day itself, with what is left of it", async () => {
    const user = await registerUser();
    await borrow(user, { dueDate: "2026-12-30" });
    await borrow(user, { kind: "lend", person: "Chị Lan", amount: 500000, dueDate: "2026-12-30" });
    for (const day of ["2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"]) await look(day, "07:00");
    const all = await told(user, "debt_due");
    expect(all.map(({ which, person, amount }) => `${which} ${person} ${amount}`).sort()).toEqual([
      "borrowSoon Anh Nam 3000000", "borrowToday Anh Nam 3000000", "lendSoon Chị Lan 500000", "lendToday Chị Lan 500000",
    ]);
  });

  it("that is paid back, or whose switch is off, says nothing", async () => {
    const [paid, off] = [await registerUser(), await registerUser()];
    const { _id: debtId } = (await borrow(paid, { dueDate: SUNDAY })).body.data;
    await send(paid, "post", "/transactions", { categoryId: (await findCategory(paid.token, "Repay debt"))._id, debtId, amount: 3000000 }).expect(201);
    await borrow(off, { dueDate: SUNDAY });
    await choose(off, { debts: false });
    await look(SUNDAY, "07:30");
    for (const user of [paid, off]) expect(await told(user, "debt_due")).toHaveLength(0);
  });
});

describe("a recurring entry", () => {
  const rule = async (user, category, fields) =>
    send(user, "post", "/recurring", { categoryId: (await findCategory(user.token, category))._id, amount: 3500000, note: "Tiền nhà", frequency: "monthly", startDate: "2026-12-28", ...fields }).expect(201);

  it("is said the evening before, and whether the wallet has enough for it", async () => {
    const [rich, poor] = [await registerUser(), await registerUser()];
    await fundCash(rich.token, 5000000);
    await fundCash(poor.token, 1000000);
    await rule(rich, "Home");
    await rule(poor, "Home", { note: "" });
    await rule(poor, "Salary", { note: "Lương", amount: 9000000 });
    await look(SUNDAY, "19:59");
    expect(await told(rich, "recurring_due")).toHaveLength(0);
    await look(SUNDAY, "20:00");
    expect(await told(rich, "recurring_due")).toEqual([{ which: "enough", name: "Tiền nhà", amount: 3500000, wallet: "Cash", available: 5000000, link: "/recurring" }]);
    expect((await told(poor, "recurring_due")).map(({ which, name }) => `${which} ${name}`).sort()).toEqual(["income Lương", "short Home"]);
    await look("2026-12-28", "20:00"); // the next one is a month away
    expect(await told(rich, "recurring_due")).toHaveLength(1);
  });

  it("is written down in the morning of its day, also when nobody opens the app", async () => {
    const user = await registerUser();
    await rule(user, "Home");
    await look("2026-12-28", "07:00");
    expect(await Transaction.countDocuments({ userId: user.user._id, amount: 3500000 })).toBe(1);
    expect(await told(user, "recurring_created")).toEqual([{ count: 1, link: "/transactions" }]);
  });

  it("that has ended says nothing", async () => {
    const user = await registerUser();
    await rule(user, "Home", { startDate: "2026-11-28", endDate: "2026-12-01" });
    await look(SUNDAY, "20:00");
    expect(await told(user, "recurring_due")).toHaveLength(0);
  });
});

describe("the month in numbers", () => {
  it("comes on the morning of the 1st, only to those who asked for it", async () => {
    const [asked, other] = [await registerUser(), await registerUser()];
    await choose(asked, { monthly: true });
    for (const user of [asked, other]) {
      await spend(user, { amount: 900000, date: "2026-11-10" });
      await spend(user, { amount: 400000, date: "2026-12-10" });
    }
    await look("2026-12-31", "07:00");
    expect(await told(asked, "monthly_summary")).toHaveLength(0);
    await look("2027-01-01", "08:15");
    expect(await told(asked, "monthly_summary")).toEqual([{ which: "less", month: "2026-12", spent: 400000, difference: 500000, link: "/reports?month=2026-12" }]);
    expect(await told(other, "monthly_summary")).toHaveLength(0);
  });

  it("leaves out a month without anything in it", async () => {
    const user = await registerUser();
    await choose(user, { monthly: true });
    await look("2027-01-01", "07:00");
    expect(await told(user, "monthly_summary")).toHaveLength(0);
  });
});

describe("the choices", () => {
  it("are kept, and only the hours of the evening are possible", async () => {
    const user = await registerUser();
    expect(user.user.preferences.notifications).toEqual({
      entries: true, recurring: true, debts: true, budget: true, goals: true, weekly: true, monthly: false, quiet: true, entryHour: 21,
    });
    const res = await choose(user, { entryHour: 20, quiet: false });
    expect(res.body.data.preferences.notifications).toMatchObject({ entryHour: 20, quiet: false, entries: true });
    expect((await send(user, "patch", "/users/me/preferences", { notifications: { entryHour: 3 } })).body).toMatchObject({ code: "VALIDATION_ERROR", message: "entryHour must be one of 19, 20, 21" });
  });
});
