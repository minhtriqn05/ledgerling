import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import Goal from "../src/models/Goal.js";
import Transaction from "../src/models/Transaction.js";
import { vietnamDay } from "../src/utils/month.js";
import { api, auth, registerUser } from "./helpers.js";

const DAY_MS = 24 * 60 * 60 * 1000;
// The no-break space between an amount and ₫ in an English note
const NBSP = String.fromCharCode(0xa0);

// Money is set aside from a wallet, at most what it has available: the tests give the Cash wallet 100.000.000 first
async function registerWithMoney(amount = 100000000) {
  const user = await registerUser();
  const cash = (await api().get("/api/wallets").set(auth(user.token))).body.data.find((wallet) => wallet.isDefault);
  await api().patch(`/api/wallets/${cash._id}`).set(auth(user.token)).send({ initialBalance: amount });
  return { ...user, cashId: cash._id };
}

// A day in Vietnam time: 0 = today, 1 = tomorrow, -1 = yesterday
function dayFromToday(offset) {
  return vietnamDay(new Date(Date.now() + offset * DAY_MS));
}

function postGoal(token, body) {
  return api().post("/api/goals").set(auth(token)).send(body);
}

// Creates a goal (target 1.000.000, no deadline) and returns it. overrides change only what the test is about.
async function createGoal(user, overrides = {}) {
  const res = await postGoal(user.token, {
    name: "New laptop",
    targetAmount: 1000000,
    color: "#4A9FE3",
    ...overrides,
  });
  expect(res.status).toBe(201);
  return res.body.data;
}

function postContribution(user, goalId, body) {
  return api().post(`/api/goals/${goalId}/contributions`).set(auth(user.token)).send(body);
}

function getGoal(user, goalId) {
  return api().get(`/api/goals/${goalId}`).set(auth(user.token));
}

// The saved amount stored in the database, to be sure a refused request changed nothing
async function savedInDatabase(goalId) {
  return (await Goal.findById(goalId)).savedAmount;
}

describe("goals: auth", () => {
  it("needs a token on every route (401)", async () => {
    const id = "6720f1b2c3d4e5f601234601";
    const contributionId = "6720f1b2c3d4e5f601234611";
    expect((await api().get("/api/goals")).status).toBe(401);
    expect((await api().post("/api/goals").send({})).status).toBe(401);
    expect((await api().get(`/api/goals/${id}`)).status).toBe(401);
    expect((await api().put(`/api/goals/${id}`).send({})).status).toBe(401);
    expect((await api().delete(`/api/goals/${id}`)).status).toBe(401);
    expect((await api().post(`/api/goals/${id}/contributions`).send({ amount: 1 })).status).toBe(401);
    expect((await api().delete(`/api/goals/${id}/contributions/${contributionId}`)).status).toBe(401);
  });

  it("refuses a token that is not valid (401)", async () => {
    const res = await api().get("/api/goals").set(auth("not-a-token"));
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, message: "Not authorized, invalid token", code: expect.any(String) });
  });
});

describe("goals: create", () => {
  let user;
  beforeAll(async () => {
    user = await registerUser();
  });

  it("creates a goal that starts empty", async () => {
    const res = await postGoal(user.token, {
      name: "  New laptop ",
      targetAmount: 20000000,
      deadline: dayFromToday(30),
      color: "#4A9FE3",
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      name: "New laptop",
      targetAmount: 20000000,
      savedAmount: 0,
      color: "#4A9FE3",
      progress: 0,
      remaining: 20000000,
      completed: false,
      contributions: [],
    });
    // The deadline is stored at noon Vietnam time, so it is the same day in Vietnam
    expect(vietnamDay(new Date(res.body.data.deadline))).toBe(dayFromToday(30));
    // Internal fields never reach the client
    expect(res.body.data.userId).toBeUndefined();
    expect(res.body.data.__v).toBeUndefined();
  });

  it("works without a deadline", async () => {
    const goal = await createGoal(user);
    expect(goal.deadline).toBeNull();
  });

  it("takes the owner from the token and ignores savedAmount, userId and contributions in the body", async () => {
    const other = await registerUser();
    const goal = await createGoal(user, {
      userId: "6720a1b2c3d4e5f601234567",
      savedAmount: 999999,
      contributions: [{ amount: 999999, date: "2026-01-01" }],
    });

    expect(goal.savedAmount).toBe(0);
    expect(goal.contributions).toEqual([]);
    expect((await Goal.findById(goal._id)).userId.toString()).toBe(user.user._id);
    // and it is not in the other user's list
    const list = await api().get("/api/goals").set(auth(other.token));
    expect(list.body.data).toEqual([]);
  });

  it.each([
    ["no name", { name: "" }, "Name is required"],
    ["a name of spaces", { name: "   " }, "Name is required"],
    ["a name that is not a string", { name: 5 }, "Name is required"],
    ["a name of 61 characters", { name: "x".repeat(61) }, "Name must be at most 60 characters"],
    ["a target of 0", { targetAmount: 0 }, "Target amount must be a whole number greater than 0"],
    ["a negative target", { targetAmount: -5 }, "Target amount must be a whole number greater than 0"],
    ["a target with decimals", { targetAmount: 1000.5 }, "Target amount must be a whole number greater than 0"],
    ["a target that is a string", { targetAmount: "1000" }, "Target amount must be a whole number greater than 0"],
    ["a target that is too big", { targetAmount: 1e15 }, "Target amount must be a whole number greater than 0"],
    ["no color", { color: undefined }, "Color must be a hex code like #FF7043"],
    ["a color that is not hex", { color: "blue" }, "Color must be a hex code like #FF7043"],
    ["a short hex color", { color: "#FFF" }, "Color must be a hex code like #FF7043"],
    ["a deadline that is not a day", { deadline: "soon" }, "Deadline must be a date in YYYY-MM-DD format"],
    ["a deadline that does not exist", { deadline: "2027-02-30" }, "Deadline must be a date in YYYY-MM-DD format"],
    ["a deadline that is a number", { deadline: 20271231 }, "Deadline must be a date in YYYY-MM-DD format"],
    ["a deadline today", { deadline: dayFromToday(0) }, "Deadline must be after today"],
    ["a deadline in the past", { deadline: dayFromToday(-1) }, "Deadline must be after today"],
  ])("refuses %s (400)", async (_label, change, message) => {
    const res = await postGoal(user.token, {
      name: "New laptop",
      targetAmount: 1000000,
      color: "#4A9FE3",
      ...change,
    });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message, code: expect.any(String) });
  });

  it("accepts tomorrow as the deadline", async () => {
    const goal = await createGoal(user, { deadline: dayFromToday(1) });
    expect(vietnamDay(new Date(goal.deadline))).toBe(dayFromToday(1));
  });

  it("treats an empty or null deadline as no deadline", async () => {
    expect((await createGoal(user, { deadline: "" })).deadline).toBeNull();
    expect((await createGoal(user, { deadline: null })).deadline).toBeNull();
  });

  it("refuses a body that is not a JSON object with a 400 and not a crash", async () => {
    const res = await api().post("/api/goals").set(auth(user.token)).send();
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});

describe("goals: list and get", () => {
  let user;
  beforeAll(async () => {
    user = await registerWithMoney();
  });

  it("returns [] when there are no goals", async () => {
    const res = await api().get("/api/goals").set(auth(user.token));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: [] });
  });

  it("puts goals still to reach first by nearest deadline, then goals without one, then completed goals", async () => {
    const far = await createGoal(user, { name: "Far", deadline: dayFromToday(90) });
    const noDeadline = await createGoal(user, { name: "No deadline" });
    const near = await createGoal(user, { name: "Near", deadline: dayFromToday(10) });
    const done = await createGoal(user, { name: "Done", targetAmount: 1000, deadline: dayFromToday(2) });
    await postContribution(user, done._id, { amount: 1000 });

    const res = await api().get("/api/goals").set(auth(user.token));
    expect(res.status).toBe(200);
    expect(res.body.data.map((g) => g.name)).toEqual(["Near", "Far", "No deadline", "Done"]);
    expect([far._id, noDeadline._id, near._id, done._id].sort()).toEqual(res.body.data.map((g) => g._id).sort());
  });

  it("returns progress, remaining and completed, and leaves the history out of the list", async () => {
    const goal = await createGoal(user, { name: "Trip", targetAmount: 4000000 });
    await postContribution(user, goal._id, { amount: 1000000, note: "First" });

    const res = await api().get("/api/goals").set(auth(user.token));
    const trip = res.body.data.find((g) => g._id === goal._id);
    expect(trip).toMatchObject({ savedAmount: 1000000, progress: 25, remaining: 3000000, completed: false });
    expect(trip.contributions).toBeUndefined();
  });

  it("returns one goal with its history, newest first", async () => {
    const goal = await createGoal(user, { name: "History" });
    await postContribution(user, goal._id, { amount: 300000, note: "old", date: dayFromToday(-5) });
    await postContribution(user, goal._id, { amount: 200000, note: "today first" });
    await postContribution(user, goal._id, { amount: -100000, note: "today second" });

    const res = await getGoal(user, goal._id);
    expect(res.status).toBe(200);
    expect(res.body.data.savedAmount).toBe(400000);
    expect(res.body.data.contributions.map((c) => c.note)).toEqual(["today second", "today first", "old"]);
    expect(res.body.data.contributions[0]).toMatchObject({ amount: -100000 });
    expect(res.body.data.contributions[0]._id).toEqual(expect.any(String));
  });

  it("shows only 99.9 while the goal is a little short, so 100 always means reached", async () => {
    const goal = await createGoal(user, { targetAmount: 100000 });
    const res = await postContribution(user, goal._id, { amount: 99996 });
    expect(res.body.data.progress).toBe(99.9);
    expect(res.body.data.completed).toBe(false);
  });

  it("answers 404 for another user's goal and for an id that does not exist", async () => {
    const other = await registerUser();
    const goal = await createGoal(user);

    const foreign = await getGoal(other, goal._id);
    expect(foreign.status).toBe(404);
    expect(foreign.body).toEqual({ success: false, message: "Goal not found", code: expect.any(String) });

    expect((await getGoal(user, "6720f1b2c3d4e5f601234699")).status).toBe(404);
    expect((await getGoal(user, "not-an-id")).status).toBe(404);
  });
});

describe("goals: update", () => {
  let user;
  beforeAll(async () => {
    user = await registerWithMoney();
  });

  function putGoal(token, id, body) {
    return api().put(`/api/goals/${id}`).set(auth(token)).send(body);
  }

  it("replaces name, target, deadline and color, and keeps the saved amount and the history", async () => {
    const goal = await createGoal(user, { deadline: dayFromToday(30) });
    await postContribution(user, goal._id, { amount: 250000 });

    const res = await putGoal(user.token, goal._id, {
      name: "Gaming laptop",
      targetAmount: 1000000,
      deadline: dayFromToday(60),
      color: "#F07D62",
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      name: "Gaming laptop",
      color: "#F07D62",
      savedAmount: 250000,
      progress: 25,
    });
    expect(vietnamDay(new Date(res.body.data.deadline))).toBe(dayFromToday(60));
    expect(res.body.data.contributions).toHaveLength(1);
  });

  it("ignores savedAmount in the body", async () => {
    const goal = await createGoal(user);
    const res = await putGoal(user.token, goal._id, {
      name: "Same",
      targetAmount: 1000000,
      color: "#4A9FE3",
      savedAmount: 1000000,
    });
    expect(res.status).toBe(200);
    expect(res.body.data.savedAmount).toBe(0);
    expect(await savedInDatabase(goal._id)).toBe(0);
  });

  it("removes the deadline when it is left out", async () => {
    const goal = await createGoal(user, { deadline: dayFromToday(30) });
    const res = await putGoal(user.token, goal._id, { name: "No more deadline", targetAmount: 1000000, color: "#4A9FE3" });
    expect(res.status).toBe(200);
    expect(res.body.data.deadline).toBeNull();
  });

  it("allows a deadline in the past, so a late goal can still be renamed", async () => {
    const goal = await createGoal(user, { deadline: dayFromToday(5) });
    const res = await putGoal(user.token, goal._id, {
      name: "Late but not given up",
      targetAmount: 1000000,
      deadline: dayFromToday(-3),
      color: "#4A9FE3",
    });
    expect(res.status).toBe(200);
    expect(vietnamDay(new Date(res.body.data.deadline))).toBe(dayFromToday(-3));
  });

  it("completes the goal when the target is lowered to what was saved", async () => {
    const goal = await createGoal(user);
    await postContribution(user, goal._id, { amount: 400000 });
    const res = await putGoal(user.token, goal._id, { name: "Smaller", targetAmount: 400000, color: "#4A9FE3" });
    expect(res.body.data).toMatchObject({ completed: true, progress: 100, remaining: 0 });
  });

  it("refuses invalid input (400) and changes nothing", async () => {
    const goal = await createGoal(user);
    const base = { name: "Valid", targetAmount: 1000000, color: "#4A9FE3" };

    const noName = await putGoal(user.token, goal._id, { ...base, name: "" });
    expect(noName.status).toBe(400);
    expect(noName.body.message).toBe("Name is required");

    const badTarget = await putGoal(user.token, goal._id, { ...base, targetAmount: 0 });
    expect(badTarget.status).toBe(400);
    expect(badTarget.body.message).toBe("Target amount must be a whole number greater than 0");

    const badColor = await putGoal(user.token, goal._id, { ...base, color: "red" });
    expect(badColor.status).toBe(400);

    const badDeadline = await putGoal(user.token, goal._id, { ...base, deadline: "tomorrow" });
    expect(badDeadline.status).toBe(400);

    expect((await Goal.findById(goal._id)).name).toBe("New laptop");
  });

  it("answers 404 for another user's goal and leaves it untouched", async () => {
    const other = await registerUser();
    const goal = await createGoal(user);

    const res = await putGoal(other.token, goal._id, { name: "Hacked", targetAmount: 1, color: "#000000" });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: "Goal not found", code: expect.any(String) });
    expect((await Goal.findById(goal._id)).name).toBe("New laptop");

    expect((await putGoal(user.token, "not-an-id", { name: "x", targetAmount: 1, color: "#000000" })).status).toBe(404);
  });
});

describe("goals: delete", () => {
  let user;
  beforeAll(async () => {
    user = await registerWithMoney();
  });

  it("deletes a goal with its history, then answers 404", async () => {
    const goal = await createGoal(user);
    await postContribution(user, goal._id, { amount: 1000 });

    const res = await api().delete(`/api/goals/${goal._id}`).set(auth(user.token));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { _id: goal._id } });
    expect(await Goal.findById(goal._id)).toBeNull();

    expect((await api().delete(`/api/goals/${goal._id}`).set(auth(user.token))).status).toBe(404);
  });

  it("answers 404 for another user's goal and does not delete it", async () => {
    const other = await registerUser();
    const goal = await createGoal(user);

    const res = await api().delete(`/api/goals/${goal._id}`).set(auth(other.token));
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: "Goal not found", code: expect.any(String) });
    expect(await Goal.findById(goal._id)).not.toBeNull();

    expect((await api().delete("/api/goals/not-an-id").set(auth(user.token))).status).toBe(404);
  });
});

describe("goals: contributions", () => {
  let user;
  beforeAll(async () => {
    user = await registerWithMoney();
  });

  it("adds money and updates the progress", async () => {
    const goal = await createGoal(user, { targetAmount: 1000000 });

    const res = await postContribution(user, goal._id, { amount: 250000, note: " Salary ", date: "2026-10-15" });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ savedAmount: 250000, progress: 25, remaining: 750000, completed: false });
    expect(res.body.data.contributions).toHaveLength(1);
    expect(res.body.data.contributions[0]).toMatchObject({ amount: 250000, note: "Salary" });
    // A day is stored at noon Vietnam time
    expect(res.body.data.contributions[0].date).toBe("2026-10-15T05:00:00.000Z");
  });

  it("uses today when no date is sent", async () => {
    const goal = await createGoal(user);
    const res = await postContribution(user, goal._id, { amount: 1000 });
    expect(vietnamDay(new Date(res.body.data.contributions[0].date))).toBe(dayFromToday(0));
    expect(res.body.data.contributions[0].note).toBe("");
  });

  it("withdraws money, including all of it", async () => {
    const goal = await createGoal(user);
    await postContribution(user, goal._id, { amount: 500000 });

    const part = await postContribution(user, goal._id, { amount: -200000, note: "Phone repair" });
    expect(part.status).toBe(201);
    expect(part.body.data).toMatchObject({ savedAmount: 300000, progress: 30 });

    const rest = await postContribution(user, goal._id, { amount: -300000 });
    expect(rest.status).toBe(201);
    expect(rest.body.data.savedAmount).toBe(0);
    expect(await savedInDatabase(goal._id)).toBe(0);
  });

  it("refuses to withdraw more than was saved (400) and changes nothing", async () => {
    const goal = await createGoal(user);
    await postContribution(user, goal._id, { amount: 100000 });

    const res = await postContribution(user, goal._id, { amount: -100001 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: "You cannot withdraw more than the saved amount", code: expect.any(String) });

    const after = await getGoal(user, goal._id);
    expect(after.body.data.savedAmount).toBe(100000);
    expect(after.body.data.contributions).toHaveLength(1);
  });

  it("refuses to withdraw from a goal with nothing saved (400)", async () => {
    const goal = await createGoal(user);
    const res = await postContribution(user, goal._id, { amount: -1 });
    expect(res.status).toBe(400);
    expect(await savedInDatabase(goal._id)).toBe(0);
  });

  it("shows Completed once the target is reached, and also when more than the target is saved", async () => {
    const goal = await createGoal(user, { targetAmount: 1000000 });

    const exact = await postContribution(user, goal._id, { amount: 1000000 });
    expect(exact.body.data).toMatchObject({ completed: true, progress: 100, remaining: 0 });

    const over = await postContribution(user, goal._id, { amount: 500000 });
    expect(over.body.data).toMatchObject({ savedAmount: 1500000, completed: true, progress: 100, remaining: 0 });

    // Withdrawing below the target makes it unfinished again
    const back = await postContribution(user, goal._id, { amount: -600000 });
    expect(back.body.data).toMatchObject({ savedAmount: 900000, completed: false, progress: 90, remaining: 100000 });
  });

  it.each([
    ["no amount", {}, "Amount must be a whole number other than 0"],
    ["an amount of 0", { amount: 0 }, "Amount must be a whole number other than 0"],
    ["an amount with decimals", { amount: 10.5 }, "Amount must be a whole number other than 0"],
    ["an amount that is a string", { amount: "1000" }, "Amount must be a whole number other than 0"],
    ["an amount that is null", { amount: null }, "Amount must be a whole number other than 0"],
    ["an amount that is too big", { amount: 1e13 }, "Amount must be a whole number other than 0"],
    ["a note that is not a string", { amount: 1000, note: 5 }, "Note must be a string"],
    ["a note of 201 characters", { amount: 1000, note: "x".repeat(201) }, "Note must be at most 200 characters"],
    ["a date that is not a day", { amount: 1000, date: "yesterday" }, "Date must be a date in YYYY-MM-DD format"],
    ["a date that does not exist", { amount: 1000, date: "2026-02-30" }, "Date must be a date in YYYY-MM-DD format"],
  ])("refuses %s (400)", async (_label, body, message) => {
    const goal = await createGoal(user);
    const res = await postContribution(user, goal._id, body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message, code: expect.any(String) });
    expect(await savedInDatabase(goal._id)).toBe(0);
  });

  it("answers 404 for another user's goal and does not change it", async () => {
    const other = await registerUser();
    const goal = await createGoal(user);

    const res = await postContribution(other, goal._id, { amount: 5000 });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: "Goal not found", code: expect.any(String) });
    expect(await savedInDatabase(goal._id)).toBe(0);

    // A withdrawal on another user's goal is 404 too, not the 400 of the owner
    expect((await postContribution(other, goal._id, { amount: -5000 })).status).toBe(404);
    expect((await postContribution(user, "not-an-id", { amount: 5000 })).status).toBe(404);
    expect((await postContribution(user, "6720f1b2c3d4e5f601234699", { amount: 5000 })).status).toBe(404);
  });

  it("adds up exactly when many deposits arrive at the same moment", async () => {
    const goal = await createGoal(user, { targetAmount: 100000000 });

    const responses = await Promise.all(
      Array.from({ length: 25 }, (_, i) => postContribution(user, goal._id, { amount: 1000 + i, note: `#${i}` }))
    );

    expect(responses.every((res) => res.status === 201)).toBe(true);
    const expected = Array.from({ length: 25 }, (_, i) => 1000 + i).reduce((sum, n) => sum + n, 0);
    const after = await getGoal(user, goal._id);
    expect(after.body.data.savedAmount).toBe(expected);
    expect(after.body.data.contributions).toHaveLength(25);
    expect(await savedInDatabase(goal._id)).toBe(expected);
  });

  it("lets only the withdrawals that the saved money can pay succeed when they arrive at the same moment", async () => {
    const goal = await createGoal(user);
    await postContribution(user, goal._id, { amount: 1000 });

    // 6 x 300 asked, only 1000 saved: exactly 3 can be paid
    const responses = await Promise.all(Array.from({ length: 6 }, () => postContribution(user, goal._id, { amount: -300 })));

    expect(responses.filter((res) => res.status === 201)).toHaveLength(3);
    expect(responses.filter((res) => res.status === 400)).toHaveLength(3);
    expect(await savedInDatabase(goal._id)).toBe(100);
    expect((await getGoal(user, goal._id)).body.data.contributions).toHaveLength(4);
  });

  it("keeps the total right when deposits and withdrawals are mixed at the same moment", async () => {
    const goal = await createGoal(user, { targetAmount: 100000000 });
    await postContribution(user, goal._id, { amount: 100000 });

    const responses = await Promise.all([
      ...Array.from({ length: 10 }, () => postContribution(user, goal._id, { amount: 500 })),
      ...Array.from({ length: 10 }, () => postContribution(user, goal._id, { amount: -200 })),
    ]);

    // 100.000 is enough for every withdrawal, so all 20 succeed: +5000 -2000
    expect(responses.every((res) => res.status === 201)).toBe(true);
    expect(await savedInDatabase(goal._id)).toBe(103000);
  });
});

describe("goals: delete a contribution", () => {
  let user;
  beforeAll(async () => {
    user = await registerWithMoney();
  });

  function deleteContribution(who, goalId, contributionId) {
    return api().delete(`/api/goals/${goalId}/contributions/${contributionId}`).set(auth(who.token));
  }

  it("takes back a deposit that was entered by mistake", async () => {
    const goal = await createGoal(user);
    const first = await postContribution(user, goal._id, { amount: 300000, note: "right" });
    const second = await postContribution(user, goal._id, { amount: 700000, note: "typo" });
    const mistake = second.body.data.contributions.find((c) => c.note === "typo");
    expect(first.status).toBe(201);

    const res = await deleteContribution(user, goal._id, mistake._id);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ savedAmount: 300000, progress: 30, completed: false });
    expect(res.body.data.contributions.map((c) => c.note)).toEqual(["right"]);
    expect(await savedInDatabase(goal._id)).toBe(300000);
  });

  it("takes back a withdrawal, so the money returns to the goal", async () => {
    const goal = await createGoal(user);
    await postContribution(user, goal._id, { amount: 500000 });
    const withdrawal = await postContribution(user, goal._id, { amount: -200000, note: "oops" });
    const entry = withdrawal.body.data.contributions.find((c) => c.note === "oops");

    const res = await deleteContribution(user, goal._id, entry._id);

    expect(res.status).toBe(200);
    expect(res.body.data.savedAmount).toBe(500000);
    expect(res.body.data.contributions).toHaveLength(1);
  });

  it("can delete a deposit that completed the goal, which makes it unfinished again", async () => {
    const goal = await createGoal(user, { targetAmount: 1000 });
    const done = await postContribution(user, goal._id, { amount: 1000 });
    expect(done.body.data.completed).toBe(true);

    const res = await deleteContribution(user, goal._id, done.body.data.contributions[0]._id);
    expect(res.body.data).toMatchObject({ savedAmount: 0, completed: false });
  });

  it("refuses to delete a deposit whose money was already withdrawn (400) and changes nothing", async () => {
    const goal = await createGoal(user);
    const deposit = await postContribution(user, goal._id, { amount: 500000, note: "deposit" });
    await postContribution(user, goal._id, { amount: -400000 });
    const entry = deposit.body.data.contributions[0];

    const res = await deleteContribution(user, goal._id, entry._id);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: "Deleting this deposit would make the saved amount negative", code: expect.any(String) });
    expect(await savedInDatabase(goal._id)).toBe(100000);
    expect((await getGoal(user, goal._id)).body.data.contributions).toHaveLength(2);
  });

  it("answers 404 when the contribution was already deleted", async () => {
    const goal = await createGoal(user);
    const added = await postContribution(user, goal._id, { amount: 1000 });
    const entry = added.body.data.contributions[0];

    expect((await deleteContribution(user, goal._id, entry._id)).status).toBe(200);
    const again = await deleteContribution(user, goal._id, entry._id);
    expect(again.status).toBe(404);
    expect(again.body).toEqual({ success: false, message: "Contribution not found", code: expect.any(String) });
    expect(await savedInDatabase(goal._id)).toBe(0);
  });

  it("takes a contribution back only once when it is deleted twice at the same moment", async () => {
    const goal = await createGoal(user);
    await postContribution(user, goal._id, { amount: 5000 });
    const added = await postContribution(user, goal._id, { amount: 2000 });
    const entry = added.body.data.contributions[0];

    const responses = await Promise.all([
      deleteContribution(user, goal._id, entry._id),
      deleteContribution(user, goal._id, entry._id),
      deleteContribution(user, goal._id, entry._id),
    ]);

    expect(responses.filter((res) => res.status === 200)).toHaveLength(1);
    expect(responses.filter((res) => res.status === 404)).toHaveLength(2);
    expect(await savedInDatabase(goal._id)).toBe(5000);
  });

  it("answers 404 for another user's goal and does not change it", async () => {
    const other = await registerUser();
    const goal = await createGoal(user);
    const added = await postContribution(user, goal._id, { amount: 1000 });
    const entry = added.body.data.contributions[0];

    const res = await deleteContribution(other, goal._id, entry._id);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: "Goal not found", code: expect.any(String) });
    expect(await savedInDatabase(goal._id)).toBe(1000);
  });

  it("answers 404 for an unknown or malformed contribution id", async () => {
    const goal = await createGoal(user);
    const unknown = await deleteContribution(user, goal._id, "6720f1b2c3d4e5f601234699");
    expect(unknown.status).toBe(404);
    expect(unknown.body.message).toBe("Contribution not found");
    expect((await deleteContribution(user, goal._id, "not-an-id")).status).toBe(404);
    expect((await deleteContribution(user, "not-an-id", "6720f1b2c3d4e5f601234699")).status).toBe(404);
  });

  it("does not accept a contribution id that belongs to another goal of the same user", async () => {
    const goalA = await createGoal(user, { name: "A" });
    const goalB = await createGoal(user, { name: "B" });
    const added = await postContribution(user, goalA._id, { amount: 1000 });
    const entry = added.body.data.contributions[0];

    const res = await deleteContribution(user, goalB._id, entry._id);
    expect(res.status).toBe(404);
    expect(await savedInDatabase(goalA._id)).toBe(1000);
  });
});

describe("savings from a wallet", () => {
  let user;
  let bank;
  beforeAll(async () => {
    user = await registerWithMoney(10000000);
    bank = (await api().post("/api/wallets").set(auth(user.token)).send({ name: "Bank", type: "bank", color: "#4A9FE3", initialBalance: 3000000 })).body.data;
  });

  const wallet = async (id) => (await api().get(`/api/wallets/${id}`).set(auth(user.token))).body.data;
  const linesOf = async (goalId) =>
    (await api().get("/api/transactions?from=2000-01-01&limit=100").set(auth(user.token))).body.data.filter((t) => t.goal?._id === goalId);

  it("sets money aside: the balance stays, saved goes up, available goes down, and a savings line is in the expenses", async () => {
    const goal = await createGoal(user, { name: "Macbook", targetAmount: 15000000 });
    const res = await postContribution(user, goal._id, { amount: 2000000, walletId: user.cashId, note: "Bonus" });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ savedAmount: 2000000, wallets: [{ wallet: { _id: user.cashId }, saved: 2000000 }] });
    expect(res.body.data.contributions[0]).toMatchObject({ amount: 2000000, note: "Bonus", wallet: { _id: user.cashId, name: "Cash" } });
    expect(await wallet(user.cashId)).toMatchObject({ balance: 10000000, saved: 2000000, available: 8000000 });

    const [line] = await linesOf(goal._id);
    // The line has the id of the contribution, the savings note in the language of the account, and is an expense
    expect(line).toMatchObject({
      _id: res.body.data.contributions[0]._id,
      type: "expense",
      amount: 2000000,
      note: `Saved 2,000,000${NBSP}₫ for Macbook · Bonus`,
      wallet: { _id: user.cashId },
      goal: { _id: goal._id, name: "Macbook" },
      category: { name: "Savings" },
    });
  });

  it("refuses to set aside more than the wallet has available (400) and changes nothing", async () => {
    const goal = await createGoal(user, { name: "Too much" });
    const before = await wallet(bank._id);
    const res = await postContribution(user, goal._id, { amount: before.available + 1, walletId: bank._id });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("SAVING_TOO_MUCH");
    expect(await wallet(bank._id)).toMatchObject({ saved: before.saved, available: before.available });
    expect(await savedInDatabase(goal._id)).toBe(0);
    expect(await linesOf(goal._id)).toEqual([]);
  });

  it("takes money back only from a wallet that holds money of this goal", async () => {
    const goal = await createGoal(user, { name: "Bike" });
    await postContribution(user, goal._id, { amount: 500000, walletId: bank._id });

    const elsewhere = await postContribution(user, goal._id, { amount: -1, walletId: user.cashId });
    expect(elsewhere.status).toBe(400);
    expect(elsewhere.body.code).toBe("WITHDRAW_TOO_MUCH");

    const back = await postContribution(user, goal._id, { amount: -200000, walletId: bank._id });
    expect(back.status).toBe(201);
    expect(back.body.data).toMatchObject({ savedAmount: 300000, wallets: [{ wallet: { _id: bank._id }, saved: 300000 }] });
    // A withdrawal is a negative savings line: the savings part of the expenses goes down again
    const lines = await linesOf(goal._id);
    expect(lines.map((line) => line.amount).sort((a, b) => a - b)).toEqual([-200000, 500000]);
    expect(lines.find((line) => line.amount < 0).note).toBe(`Took 200,000${NBSP}₫ out of Bike`);
  });

  it("refuses an archived wallet for a deposit (409) and the wallet of another user (404)", async () => {
    const goal = await createGoal(user, { name: "Wallet checks" });
    const old = (await api().post("/api/wallets").set(auth(user.token)).send({ name: "Old", type: "cash", color: "#4A9FE3", initialBalance: 50000 })).body.data;
    await api().patch(`/api/wallets/${old._id}`).set(auth(user.token)).send({ archived: true });
    const archived = await postContribution(user, goal._id, { amount: 1000, walletId: old._id });
    expect(archived.status).toBe(409);
    expect(archived.body.code).toBe("WALLET_ARCHIVED");

    const stranger = await registerWithMoney();
    const foreign = await postContribution(user, goal._id, { amount: 1000, walletId: stranger.cashId });
    expect(foreign.status).toBe(404);
    expect(foreign.body.code).toBe("WALLET_NOT_FOUND");

    expect((await postContribution(user, goal._id, { amount: 1000, walletId: "nope" })).status).toBe(400);
  });

  it("takes the contribution back when its savings line is deleted from the transactions", async () => {
    const goal = await createGoal(user, { name: "Line delete" });
    const added = await postContribution(user, goal._id, { amount: 400000, walletId: bank._id });
    const lineId = added.body.data.contributions[0]._id;
    const before = await wallet(bank._id);

    const res = await api().delete(`/api/transactions/${lineId}`).set(auth(user.token));
    expect(res.status).toBe(200);
    expect(await savedInDatabase(goal._id)).toBe(0);
    expect((await getGoal(user, goal._id)).body.data.contributions).toEqual([]);
    expect(await wallet(bank._id)).toMatchObject({ saved: before.saved - 400000, available: before.available + 400000 });
  });

  it("refuses to delete a deposit line whose money was already taken back (400), and to edit a savings line (409)", async () => {
    const goal = await createGoal(user, { name: "Locked line" });
    const added = await postContribution(user, goal._id, { amount: 300000, walletId: bank._id });
    await postContribution(user, goal._id, { amount: -250000, walletId: bank._id });
    const lineId = added.body.data.contributions.at(-1)._id;

    const deleted = await api().delete(`/api/transactions/${lineId}`).set(auth(user.token));
    expect(deleted.status).toBe(400);
    expect(deleted.body.code).toBe("DEPOSIT_IN_USE");

    const edited = await api().patch(`/api/transactions/${lineId}`).set(auth(user.token)).send({ amount: 1 });
    expect(edited.status).toBe(409);
    expect(edited.body.code).toBe("TRANSACTION_LOCKED");

    const bulk = await api().post("/api/transactions/bulk-delete").set(auth(user.token)).send({ ids: [lineId] });
    expect(bulk.status).toBe(409);
    expect(bulk.body.code).toBe("SAVINGS_IN_SELECTION");
    expect(await savedInDatabase(goal._id)).toBe(50000);
  });

  it("deleting a goal deletes its savings lines, so its money is available again", async () => {
    const goal = await createGoal(user, { name: "Given up" });
    await postContribution(user, goal._id, { amount: 100000, walletId: bank._id });
    const before = await wallet(bank._id);

    expect((await api().delete(`/api/goals/${goal._id}`).set(auth(user.token))).status).toBe(200);
    expect(await linesOf(goal._id)).toEqual([]);
    expect(await wallet(bank._id)).toMatchObject({ balance: before.balance, available: before.available + 100000 });
  });

  // Set aside on the last day of a year, partly taken back on the first day of the next one
  it("counts a withdrawal in its own month and not in the month the money was set aside", async () => {
    const saver = await registerWithMoney(10000000);
    const goal = await createGoal(saver, { name: "Tet trip" });
    const read = async (path) => (await api().get(path).set(auth(saver.token))).body.data;
    expect((await postContribution(saver, goal._id, { amount: 2000000, walletId: saver.cashId, date: "2025-12-31" })).status).toBe(201);
    expect((await postContribution(saver, goal._id, { amount: -500000, walletId: saver.cashId, date: "2026-01-01" })).status).toBe(201);

    expect(await read("/api/stats/summary?month=2025-12")).toMatchObject({ totalExpense: 2000000, savingExpense: 2000000, actualExpense: 0 });
    const january = await read("/api/stats/summary?month=2026-01");
    expect(january).toMatchObject({ totalExpense: -500000, savingExpense: -500000, actualExpense: 0, totalIncome: 0 });
    expect(january.byMonth.slice(-2)).toEqual([
      { month: "2025-12", income: 0, expense: 2000000, saving: 2000000 },
      { month: "2026-01", income: 0, expense: -500000, saving: -500000 },
    ]);
    expect((await read("/api/stats/daily?month=2025-12")).days.at(-1)).toEqual({ date: "2025-12-31", actual: 0, saving: 2000000 });
    expect((await read("/api/stats/daily?month=2026-01")).days[0]).toEqual({ date: "2026-01-01", actual: 0, saving: -500000 });
    // The wallet has the numbers of now, whatever the month
    expect(await read(`/api/wallets/${saver.cashId}`)).toMatchObject({ balance: 10000000, saved: 1500000, available: 8500000 });
  });

  it("counts the money of a contribution made before savings came from wallets in the default wallet", async () => {
    const goal = await createGoal(user, { name: "Old goal" });
    // What an older version of the app stored: no wallet and no savings line
    await Goal.updateOne(
      { _id: goal._id },
      { $inc: { savedAmount: 70000 }, $push: { contributions: { amount: 70000, note: "Old", date: new Date() } } }
    );
    const before = await wallet(user.cashId);
    const res = await getGoal(user, goal._id);
    expect(res.body.data).toMatchObject({ savedAmount: 70000, wallets: [{ wallet: { _id: user.cashId }, saved: 70000 }] });
    expect(res.body.data.contributions[0].wallet).toMatchObject({ _id: user.cashId });

    // It can be taken back from the default wallet
    const back = await postContribution(user, goal._id, { amount: -70000 });
    expect(back.status).toBe(201);
    expect(await wallet(user.cashId)).toMatchObject({ saved: before.saved - 70000 });
  });

  // The money of an older goal was never counted as an expense, so taking it back must not lower the expenses
  describe("taking back money that was set aside before savings had lines", () => {
    let old;
    let goal;
    const move = (amount) => postContribution(old, goal._id, { amount });
    const entryOf = async (amount) => (await getGoal(old, goal._id)).body.data.contributions.find((entry) => entry.amount === amount);
    const remove = async (amount) =>
      (await api().delete(`/api/goals/${goal._id}/contributions/${(await entryOf(amount))._id}`).set(auth(old.token))).status;
    const expenses = async () => (await api().get("/api/stats/summary").set(auth(old.token))).body.data.totalExpense;
    const amounts = async () => (await Transaction.find({ goalId: goal._id }).sort({ amount: 1 })).map((line) => line.amount);

    beforeEach(async () => {
      old = await registerWithMoney(1000000);
      goal = await createGoal(old, { name: "Old goal" });
      await Goal.updateOne(
        { _id: goal._id },
        { $inc: { savedAmount: 300000 }, $push: { contributions: { amount: 300000, note: "Old", date: new Date("2026-10-05T05:00:00.000Z") } } }
      );
    });

    it("makes no line, and the total expense stays what was really spent", async () => {
      expect((await move(-300000)).status).toBe(201);
      expect(await amounts()).toEqual([]);
      expect(await expenses()).toBe(0);
      expect((await getGoal(old, goal._id)).body.data).toMatchObject({ savedAmount: 0, wallets: [] });
      const cash = (await api().get(`/api/wallets/${old.cashId}`).set(auth(old.token))).body.data;
      expect(cash).toMatchObject({ balance: 1000000, saved: 0, available: 1000000 });
    });

    it("counts the part that takes back newer money, with that amount in the note", async () => {
      await move(100000);
      const res = await move(-150000);
      expect(res.body.data).toMatchObject({ savedAmount: 250000 });
      expect(res.body.data.contributions[0].amount).toBe(-150000);
      expect(await amounts()).toEqual([-100000, 100000]);
      expect((await Transaction.findOne({ goalId: goal._id, amount: -100000 })).note).toBe(`Took 100,000${NBSP}₫ out of Old goal`);
      expect(await expenses()).toBe(0);
    });

    it("corrects the line of a later withdrawal when a contribution before it is deleted", async () => {
      await move(100000);
      await move(-150000);

      // Without the deposit of 100.000, the whole withdrawal took back older money
      expect(await remove(100000)).toBe(200);
      expect(await amounts()).toEqual([]);

      // 80.000 set aside now; without the older deposit the withdrawal can only have taken back counted money
      await move(200000);
      expect(await remove(300000)).toBe(200);
      expect(await amounts()).toEqual([-150000, 200000]);
      const line = await Transaction.findOne({ goalId: goal._id, amount: -150000 });
      expect(line).toMatchObject({ note: `Took 150,000${NBSP}₫ out of Old goal`, type: "expense" });
      expect(String(line._id)).toBe((await entryOf(-150000))._id);
      expect(await expenses()).toBe(50000);
    });

    it("changes the amount of a line that stays", async () => {
      await move(100000);
      await move(60000);
      await move(-150000);
      expect(await amounts()).toEqual([-150000, 60000, 100000]);
      expect(await remove(100000)).toBe(200);
      expect(await amounts()).toEqual([-60000, 60000]);
      expect((await Transaction.findOne({ goalId: goal._id, amount: -60000 })).note).toBe(`Took 60,000${NBSP}₫ out of Old goal`);
    });
  });

  it("takes a contribution back when its savings line cannot be saved", async () => {
    const goal = await createGoal(user, { name: "No line" });
    const before = await wallet(user.cashId);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const spy = vi.spyOn(Transaction, "create").mockRejectedValueOnce(new Error("the database is not there"));
    const res = await postContribution(user, goal._id, { amount: 1000 });
    spy.mockRestore();
    log.mockRestore();

    expect(res.status).toBe(500);
    expect((await getGoal(user, goal._id)).body.data).toMatchObject({ savedAmount: 0, contributions: [] });
    expect(await linesOf(goal._id)).toEqual([]);
    expect(await wallet(user.cashId)).toMatchObject({ saved: before.saved, available: before.available });
  });

  it("repairs the lines of a goal the next time it changes", async () => {
    const goal = await createGoal(user, { name: "Repair" });
    await postContribution(user, goal._id, { amount: 1000 });
    await postContribution(user, goal._id, { amount: 2000 });
    await postContribution(user, goal._id, { amount: 3000 });
    const lines = await linesOf(goal._id);
    const lineOf = (amount) => lines.find((line) => line.amount === amount)._id;
    // One line is lost, one has a wrong amount, and one has no contribution
    await Transaction.deleteOne({ _id: lineOf(1000) });
    await Transaction.updateOne({ _id: lineOf(2000) }, { $set: { amount: 1 } });
    await Goal.updateOne({ _id: goal._id }, { $inc: { savedAmount: -3000 }, $pull: { contributions: { _id: lineOf(3000) } } });

    expect((await postContribution(user, goal._id, { amount: 4000 })).status).toBe(201);
    expect((await linesOf(goal._id)).map((line) => line.amount).sort((a, b) => a - b)).toEqual([1000, 2000, 4000]);
  });

  it("writes the note of the savings line in Vietnamese for an account that uses the app in Vietnamese", async () => {
    const vietnamese = await registerUser({ language: "vi" });
    await api().patch("/api/users/me/preferences").set(auth(vietnamese.token)).send({ language: "vi" });
    const cash = (await api().get("/api/wallets").set(auth(vietnamese.token))).body.data[0];
    await api().patch(`/api/wallets/${cash._id}`).set(auth(vietnamese.token)).send({ initialBalance: 10000000 });
    const goal = (await postGoal(vietnamese.token, { name: "Macbook", targetAmount: 15000000, color: "#4A9FE3" })).body.data;

    await api().post(`/api/goals/${goal._id}/contributions`).set(auth(vietnamese.token)).send({ amount: 2000000 });
    const list = await api().get("/api/transactions?from=2000-01-01").set(auth(vietnamese.token));
    expect(list.body.data[0]).toMatchObject({ note: "Tiết kiệm 2.000.000đ cho Macbook", category: { name: "Tiết kiệm" } });
  });

  it("never sets aside more than is available when deposits arrive at the same moment", async () => {
    const small = await registerWithMoney(1000);
    const goal = (await postGoal(small.token, { name: "Race", targetAmount: 5000, color: "#4A9FE3" })).body.data;

    const responses = await Promise.all(Array.from({ length: 4 }, () => postContribution(small, goal._id, { amount: 600 })));
    const done = responses.filter((res) => res.status === 201).length;
    expect(done).toBeLessThanOrEqual(1);
    expect(responses.every((res) => [201, 400].includes(res.status))).toBe(true);
    const cash = (await api().get(`/api/wallets/${small.cashId}`).set(auth(small.token))).body.data;
    expect(cash.saved).toBe(done * 600);
    expect(cash.available).toBeGreaterThanOrEqual(0);
  });

  // Requests that arrive between a check and the change it was made for. The next call of a model method waits until
  // `meanwhile` is done; the calls after it work as usual.
  describe("another request between the check and the change", () => {
    function beforeNext(model, method, meanwhile) {
      const original = model[method].bind(model);
      return vi.spyOn(model, method).mockImplementationOnce(async (...args) => {
        await meanwhile();
        return original(...args);
      });
    }
    const cashOf = async (who) => (await api().get(`/api/wallets/${who.cashId}`).set(auth(who.token))).body.data;
    const linesOf = (goal) => Transaction.countDocuments({ goalId: goal._id });
    const removeEntry = (who, goal, entry) => api().delete(`/api/goals/${goal._id}/contributions/${entry._id}`).set(auth(who.token));

    // 1.000 in the wallet, a goal that took 600 back, and a second goal
    async function withWithdrawal() {
      const small = await registerWithMoney(1000);
      const goal = await createGoal(small, { name: "First" });
      const other = await createGoal(small, { name: "Second" });
      await postContribution(small, goal._id, { amount: 1000 });
      const res = await postContribution(small, goal._id, { amount: -600, note: "oops" });
      return { small, goal, other, withdrawal: res.body.data.contributions.find((entry) => entry.amount === -600) };
    }

    it("puts a withdrawal back when its money was set aside for another goal meanwhile (400)", async () => {
      const { small, goal, other, withdrawal } = await withWithdrawal();
      const spy = beforeNext(Goal, "findOneAndUpdate", async () => {
        expect((await postContribution(small, other._id, { amount: 600 })).status).toBe(201);
      });
      const res = await removeEntry(small, goal, withdrawal);
      spy.mockRestore();

      expect(res.status).toBe(400);
      expect(res.body.code).toBe("SAVING_TOO_MUCH");
      const after = (await getGoal(small, goal._id)).body.data;
      expect(after.savedAmount).toBe(400);
      expect(after.contributions).toContainEqual(withdrawal);
      expect(after.contributions.map((entry) => entry.amount)).toEqual([-600, 1000]);
      expect(await linesOf(goal)).toBe(2);
      expect(await cashOf(small)).toMatchObject({ balance: 1000, saved: 1000, available: 0 });
    });

    it("does not put a withdrawal back when the goal gave its money to another withdrawal meanwhile", async () => {
      const { small, goal, other, withdrawal } = await withWithdrawal();
      const spies = [
        beforeNext(Goal, "findOneAndUpdate", () => postContribution(small, other._id, { amount: 600 })),
        beforeNext(Goal, "updateOne", async () => {
          expect((await postContribution(small, goal._id, { amount: -1000 })).status).toBe(201);
        }),
      ];
      const res = await removeEntry(small, goal, withdrawal);
      spies.forEach((spy) => spy.mockRestore());

      expect(res.status).toBe(200);
      expect((await getGoal(small, goal._id)).body.data).toMatchObject({ savedAmount: 0, wallets: [] });
      expect(await linesOf(goal)).toBe(2);
      expect(await cashOf(small)).toMatchObject({ saved: 600, available: 400 });
    });

    it("keeps a deposit whose money was withdrawn again before it could be undone", async () => {
      const small = await registerWithMoney(1000);
      const goal = await createGoal(small, { name: "First" });
      const other = await createGoal(small, { name: "Second" });
      const spies = [
        beforeNext(Goal, "findOneAndUpdate", () => postContribution(small, other._id, { amount: 600 })),
        beforeNext(Goal, "updateOne", async () => {
          expect((await postContribution(small, goal._id, { amount: -700 })).status).toBe(201);
        }),
      ];
      const res = await postContribution(small, goal._id, { amount: 700 });
      spies.forEach((spy) => spy.mockRestore());

      expect(res.status).toBe(201);
      expect((await getGoal(small, goal._id)).body.data).toMatchObject({ savedAmount: 0, wallets: [] });
      expect(await linesOf(goal)).toBe(2);
      expect(await cashOf(small)).toMatchObject({ saved: 600, available: 400 });
    });

    it("leaves no savings line behind when the goal was deleted meanwhile (404)", async () => {
      const small = await registerWithMoney(1000);
      const goal = await createGoal(small);
      const spy = beforeNext(Transaction, "create", async () => {
        expect((await api().delete(`/api/goals/${goal._id}`).set(auth(small.token))).status).toBe(200);
      });
      const res = await postContribution(small, goal._id, { amount: 500 });
      spy.mockRestore();

      expect(res.status).toBe(404);
      expect(res.body.code).toBe("GOAL_NOT_FOUND");
      expect(await linesOf(goal)).toBe(0);
      expect(await cashOf(small)).toMatchObject({ balance: 1000, saved: 0, available: 1000 });
    });
  });
});
