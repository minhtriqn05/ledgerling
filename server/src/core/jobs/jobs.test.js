import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { change } from "../db/change.ts";
import { registerUser } from "../../../tests/helpers.js";
import Job from "./Job.ts";
import { addJob, onJob, startJobs, stopJobs } from "./jobs.ts";

// The server may fall asleep or be replaced in the middle of a job, and nobody is there to press a button again

const START = new Date("2026-10-15T03:00:00Z");
const work = vi.fn();
onJob("check-ledgers", work);

beforeEach(async () => {
  await Job.deleteMany();
  // Only the date: the queue and MongoDB go on with real timers. vi.waitFor moves it on by 50 ms each time it looks.
  vi.useFakeTimers({ toFake: ["Date"], now: START });
  work.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  stopJobs();
  vi.useRealTimers();
});

const add = (key = "a", runAt) => addJob("check-ledgers", { userId: key }, key, runAt);
const jobs = () => Job.find().sort({ _id: 1 }).lean();
// A busy machine needs more than the second vi.waitFor gives by itself
const PATIENCE = { timeout: 10_000 };
const until = (state) => vi.waitFor(async () => expect((await jobs()).map((job) => job.state)).toEqual([state].flat()), PATIENCE);
const later = (seconds) => vi.setSystemTime(Date.now() + seconds * 1000);
const turn = () => {
  stopJobs();
  startJobs();
};

describe("a job", () => {
  it("is done once the queue is on, one after the other", async () => {
    let running = 0;
    let most = 0;
    work.mockImplementation(async () => {
      most = Math.max(most, (running += 1));
      await new Promise((resolve) => setTimeout(resolve, 5));
      running -= 1;
    });
    await add("a");
    await add("b");
    expect(work).not.toHaveBeenCalled();
    startJobs();
    await until(["done", "done"]);
    expect(work.mock.calls).toEqual([[{ userId: "a" }], [{ userId: "b" }]]);
    expect(most).toBe(1);
  });

  it("wakes the queue by itself", async () => {
    startJobs();
    await add();
    await until("done");
    expect((await jobs())[0].doneAt - START).toBeLessThan(1000);
  });

  it("is not added twice while it waits, but again once it is done", async () => {
    await add();
    await Promise.all([add(), add()]);
    expect(await jobs()).toHaveLength(1);
    startJobs();
    await until("done");
    await add();
    await until(["done", "done"]);
  });

  it("belongs to the change it is added in: not saved, not done", async () => {
    startJobs();
    const { user } = await registerUser();
    const failing = change(user._id, async () => {
      await add();
      throw new Error("no more room");
    });
    await expect(failing).rejects.toThrow("no more room");
    expect(await jobs()).toEqual([]);

    await change(user._id, () => add());
    await until("done");
  });

  it("for later waits for its time", async () => {
    await add("a", new Date(START.getTime() + 60_000));
    turn();
    await add("b");
    await until(["waiting", "done"]);
    later(61);
    turn();
    await until(["done", "done"]);
  });
});

describe("a job that fails", () => {
  it("is tried again later, each time a little later, and is given up after the fifth time", async () => {
    work.mockRejectedValue(new Error("the database is away"));
    await add();
    for (const [tries, pause] of [[1, 10], [2, 20], [3, 40], [4, 80]]) {
      turn();
      await vi.waitFor(async () => expect((await jobs())[0]).toMatchObject({ state: "waiting", tries, error: "the database is away" }), PATIENCE);
      expect(Math.round(((await jobs())[0].runAt - Date.now()) / 1000)).toBe(pause);
      later(pause + 1);
    }
    turn();
    await until("failed");
    later(24 * 60 * 60);
    turn();
    await add("b");
    await vi.waitFor(() => expect(work).toHaveBeenCalledTimes(6), PATIENCE);
    expect((await jobs())[0]).toMatchObject({ state: "failed", tries: 5 });
  });

  it("does not hold up the others", async () => {
    work.mockRejectedValueOnce(new Error("only this one"));
    await add("a");
    await add("b");
    startJobs();
    await until(["waiting", "done"]);
  });

  it("and that nobody knows is one of them: an older server can meet a job of a newer one", async () => {
    await Job.create({ type: "from the future", key: "f", runAt: START });
    startJobs();
    await vi.waitFor(async () => expect((await jobs())[0]).toMatchObject({ state: "waiting", tries: 1, error: 'Nobody knows how to do "from the future"' }), PATIENCE);
  });
});

describe("a server that stopped in the middle of a job", () => {
  const leftBehind = (tries = 1) =>
    Job.create({ type: "check-ledgers", data: { userId: "a" }, key: "a", state: "running", tries, runAt: START, leasedUntil: new Date(START.getTime() + 5 * 60_000) });

  it("leaves it to the next one, after its time is up", async () => {
    await leftBehind();
    startJobs();
    await add("b");
    await until(["running", "done"]);
    expect(work).toHaveBeenCalledTimes(1);

    later(5 * 60);
    turn();
    await until(["done", "done"]);
    expect(work).toHaveBeenLastCalledWith({ userId: "a" });
  });

  it("is not taken down by the same job for ever", async () => {
    await leftBehind(5);
    later(5 * 60);
    startJobs();
    await until("failed");
    expect(work).not.toHaveBeenCalled();
  });
});

it("a queue that is off starts nothing new", async () => {
  startJobs();
  // It is off when its last question to the database is answered, or that one could still find the new job
  await stopJobs();
  await add();
  await new Promise((resolve) => setTimeout(resolve, 50));
  await until("waiting");
});
