import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerUser } from "../../../tests/helpers.js";
import AccountState from "../db/AccountState.ts";
import { change } from "../db/change.ts";
import Event from "./Event.ts";
import { handleLeftOver, missedBy, say, when } from "./events.ts";

// A write says what happened, the other parts of the app follow. What they do must neither get lost nor hold up the write.

const handler = vi.fn();
when("repeated", handler);

let userId;
beforeEach(async () => {
  handler.mockReset().mockResolvedValue(undefined);
  userId = (await registerUser()).user._id;
  await Event.deleteMany();
});
afterEach(() => vi.useRealTimers());

const NEWS = { transactionIds: ["6a0000000000000000000001"] };
const write = () => change(userId, async () => say("repeated", NEWS));
const events = () => Event.find({ userId, type: "repeated" }).lean();
const aMomentLater = (minutes = 2) => vi.setSystemTime(Date.now() + minutes * 60_000);

describe("an event", () => {
  it("is heard once the write is saved, with the number of the write", async () => {
    let isSaved;
    handler.mockImplementation(async () => (isSaved = (await events()).length === 1));
    await write();
    const { seq } = await AccountState.findById(userId).lean();
    expect(handler.mock.calls[0]).toEqual([userId, NEWS, expect.any(Number)]);
    expect(handler.mock.calls[0][2]).toBeLessThanOrEqual(seq);
    expect(isSaved).toBe(true);
    expect((await events())[0]).toMatchObject({ done: true, tries: 0 });
  });

  it("whose handler fails takes nothing back: the write stays, and it is tried again", async () => {
    handler.mockRejectedValueOnce(new Error("no connection"));
    await expect(write()).resolves.toBeUndefined();
    expect((await events())[0]).toMatchObject({ done: false, tries: 1 });

    // Not in the same moment: somebody else may still be at it
    await handleLeftOver();
    expect(handler).toHaveBeenCalledTimes(1);

    vi.useFakeTimers({ toFake: ["Date"] });
    aMomentLater();
    await handleLeftOver();
    expect(handler).toHaveBeenCalledTimes(2);
    expect((await events())[0]).toMatchObject({ done: true, tries: 1 });
  });

  it("is tried again by itself two minutes later, not only when the server starts", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"], shouldAdvanceTime: true });
    handler.mockRejectedValueOnce(new Error("no connection"));
    await write();
    await vi.advanceTimersByTimeAsync(2 * 60_000);
    vi.useRealTimers();
    await vi.waitFor(async () => expect((await events())[0]).toMatchObject({ done: true }), { timeout: 10_000 });
  });

  it("is given up after the fifth time", async () => {
    handler.mockRejectedValue(new Error("a mistake in the code"));
    await write();
    vi.useFakeTimers({ toFake: ["Date"] });
    for (let i = 0; i < 6; i += 1) {
      aMomentLater();
      await handleLeftOver();
    }
    expect(handler).toHaveBeenCalledTimes(5);
    expect((await events())[0]).toMatchObject({ done: true, tries: 5 });
  });

  it("that a stopped server left behind is handled by the next one", async () => {
    await Event.create({ userId, seq: 1, type: "repeated", data: NEWS, at: new Date(Date.now() - 2 * 60_000) });
    await handleLeftOver();
    expect(handler).toHaveBeenCalledWith(userId, NEWS, 1);
    expect((await events())[0].done).toBe(true);
  });
});

describe("a device that was away", () => {
  const changed = (...resources) => change(userId, async ({ seq }) => (say("changed", { resources }), seq));

  it("hears each kind of data that changed since, once", async () => {
    const since = await changed("wallets");
    await changed("transactions", "wallets");
    const seq = await changed("wallets");
    expect(await missedBy(userId, since)).toEqual({ resources: ["transactions", "wallets"], seq });
    expect(await missedBy(userId, seq)).toEqual({ resources: [], seq });
  });

  it("loads everything when the events do not reach back that far, or when it knows more than this database", async () => {
    const since = await changed("wallets");
    const gone = await changed("budgets");
    const seq = await changed("wallets");
    await Event.deleteMany({ userId, seq: gone });
    expect(await missedBy(userId, since)).toEqual({ resources: ["everything"], seq });
    expect(await missedBy(userId, seq + 5)).toEqual({ resources: ["everything"], seq });
  });

  it("hears only about its own account", async () => {
    const stranger = (await registerUser()).user._id;
    await changed("wallets");
    expect((await missedBy(stranger)).resources).not.toContain("wallets");
    expect(await missedBy("6a0000000000000000000009")).toEqual({ resources: [], seq: 0 });
  });
});

it("keeps two indexes on the same date: one for what is open, one that removes old ones after two weeks", async () => {
  await Event.syncIndexes();
  const indexes = await Event.listIndexes();
  expect(indexes.find(({ name }) => name === "openEvents")).toMatchObject({ key: { at: 1 }, partialFilterExpression: { done: false } });
  expect(indexes.find(({ name }) => name === "oldEvents")).toMatchObject({ key: { at: 1 }, expireAfterSeconds: 14 * 24 * 60 * 60 });
});
