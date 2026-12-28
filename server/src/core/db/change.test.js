import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import Event from "../events/Event.ts";
import { say } from "../events/events.ts";
import Category from "../../modules/categories/Category.ts";
import AccountState from "./AccountState.ts";
import { change, currentChange, onceSaved, ownChange, together } from "./change.ts";
import { registerUser } from "../../../tests/helpers.js";

// Every write of a user is one MongoDB transaction: all of it is saved, or nothing, and two of them never run through
// each other. Everything else the API promises about money stands on this.

let userId;
beforeEach(async () => {
  userId = (await registerUser()).user._id;
});
afterEach(() => vi.restoreAllMocks());

const seqOf = async (id = userId) => (await AccountState.findById(id).lean()).seq;
const pets = (name = "Pets") => ({ userId, name, type: "expense", color: "#4A9FE3" });
const names = async () => (await Category.find({ userId, name: /^Pets/ }).sort({ name: 1 })).map(({ name }) => name);

describe("a change", () => {
  it("saves everything together, with a number of its own", async () => {
    const before = await seqOf();
    const answer = await change(userId, async ({ seq }) => {
      await Category.create(pets("Pets 1"));
      await Category.create(pets("Pets 2"));
      say("changed", { resources: ["categories"] });
      return seq;
    });
    expect(answer).toBe(before + 1);
    expect(await seqOf()).toBe(before + 1);
    expect(await names()).toEqual(["Pets 1", "Pets 2"]);
    expect(await Event.countDocuments({ userId, seq: answer })).toBe(1);
  });

  it("saves nothing at all when something in it fails, and keeps what it wanted to say to itself", async () => {
    const before = await seqOf();
    const task = vi.fn();
    const failing = change(userId, async () => {
      await Category.create(pets());
      say("changed", { resources: ["categories"] });
      onceSaved(task);
      throw new Error("no more room");
    });
    await expect(failing).rejects.toThrow("no more room");
    expect(await names()).toEqual([]);
    expect(await seqOf()).toBe(before);
    expect(await Event.countDocuments({ userId, seq: { $gt: before } })).toBe(0);
    expect(task).not.toHaveBeenCalled();
  });

  it("is one with the changes of the services it calls", async () => {
    const before = await seqOf();
    await change(userId, async (outer) => {
      await change(userId, async (inner) => {
        expect(inner).toBe(outer);
        await Category.create(pets());
      });
    });
    expect(await seqOf()).toBe(before + 1);
    expect(currentChange()).toBeUndefined();
  });

  it("does the small tasks at the end of it only once everything is saved", async () => {
    const seen = [];
    await change(userId, async () => {
      onceSaved(() => seen.push("after"));
      seen.push("in it");
    });
    onceSaved(() => seen.push("no change, at once"));
    expect(seen).toEqual(["in it", "after", "no change, at once"]);
  });

  it("is needed for what only makes sense inside of one", () => {
    expect(() => ownChange()).toThrow("belongs into a change()");
  });
});

describe("two changes of one user", () => {
  // Reads a number, waits a moment and writes it back one higher: the way a balance check could go wrong
  const count = (id) =>
    change(id, async () => {
      const found = await Category.findOne({ userId: id, name: "Counter" });
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (found) await Category.updateOne({ _id: found._id }, { color: `#${String(Number(found.color.slice(1)) + 1).padStart(6, "0")}` });
      else await Category.create({ ...pets("Counter"), userId: id, color: "#000001" });
    });

  it("take turns, so none is lost", async () => {
    await Promise.all(Array.from({ length: 12 }, () => count(userId)));
    expect((await Category.findOne({ userId, name: "Counter" })).color).toBe("#000012");
  });

  it("go on after one of them failed", async () => {
    const failing = change(userId, () => Promise.reject(new Error("only this one")));
    const next = count(userId);
    await expect(failing).rejects.toThrow("only this one");
    await next;
    expect((await Category.findOne({ userId, name: "Counter" })).color).toBe("#000001");
  });

  // During a deploy two servers answer for a moment. They cannot wait for each other in memory: the database makes them.
  it("on two servers do not run through each other either: the second one starts again with what the first one saved", async () => {
    const other = await mongoose.startSession();
    other.startTransaction();
    await AccountState.updateOne({ _id: userId }, { $inc: { seq: 1 } }, { session: other });
    await Category.collection.insertOne({ ...pets("Pets of the other server"), userId: new mongoose.Types.ObjectId(userId) }, { session: other });

    const work = vi.fn(async () => {
      if ((await names()).length > 0) return "there is one already";
      await Category.create(pets());
      return "made one";
    });
    const mine = change(userId, work);
    await new Promise((resolve) => setTimeout(resolve, 100));
    await other.commitTransaction();
    await other.endSession();

    expect(await mine).toBe("there is one already");
    expect(await names()).toEqual(["Pets of the other server"]);
  });

  it("of different users do not wait for each other", async () => {
    const stranger = (await registerUser()).user._id;
    let finish;
    const slow = change(userId, () => new Promise((resolve) => (finish = resolve)));
    await expect(change(stranger, async () => "done")).resolves.toBe("done");
    await vi.waitFor(() => expect(finish).toBeDefined(), { timeout: 10_000 });
    finish("slow one");
    await expect(slow).resolves.toBe("slow one");
  });
});

describe("together", () => {
  const running = () => {
    const state = { now: 0, most: 0 };
    const task = (answer) => async () => {
      state.now += 1;
      state.most = Math.max(state.most, state.now);
      await new Promise((resolve) => setTimeout(resolve, 5));
      state.now -= 1;
      return answer;
    };
    return { state, task };
  };

  it("asks everything at the same moment", async () => {
    const { state, task } = running();
    expect(await together(task("a"), task("b"), task("c"))).toEqual(["a", "b", "c"]);
    expect(state.most).toBe(3);
  });

  it("asks one after the other inside a change: a transaction takes one command at a time", async () => {
    const { state, task } = running();
    expect(await change(userId, () => together(task("a"), task("b"), task("c")))).toEqual(["a", "b", "c"]);
    expect(state.most).toBe(1);
  });
});
