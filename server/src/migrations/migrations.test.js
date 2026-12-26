import { createHash } from "node:crypto";
import mongoose from "mongoose";
import { beforeEach, describe, expect, it } from "vitest";
import { api, auth, findCategory, fundCash, registerUser } from "../../tests/helpers.js";
import Migration from "../core/db/Migration.ts";
import { MIGRATIONS } from "./index.ts";
import { runMigrations } from "./run.ts";

// They run once, on the real data, started by hand. So: looking first changes nothing, doing it twice is safe, and the app
// shows the same numbers before and after.

const db = () => mongoose.connection.db;
// Everything there is: the documents and the indexes of every collection
async function everything() {
  const names = (await db().listCollections().toArray()).map(({ name }) => name).sort();
  const parts = [];
  for (const name of names) {
    const documents = await db().collection(name).find().sort({ _id: 1 }).toArray();
    const indexes = await db().collection(name).indexes();
    parts.push(name, JSON.stringify(documents), JSON.stringify(indexes.map((index) => index.name).sort()));
  }
  return createHash("sha256").update(parts.join("\n")).digest("hex");
}
async function run(isForReal) {
  const lines = [];
  await runMigrations(isForReal, (line) => lines.push(line));
  return lines;
}

let user;
beforeEach(async () => {
  await Migration.deleteMany();
  user = await registerUser();
  await fundCash(user.token, 1000000);
  const food = await findCategory(user.token, "Food");
  await api().post("/api/transactions").set(auth(user.token)).send({ categoryId: food._id, amount: 45000 }).expect(201);
  // A database of an earlier version has indexes that nothing uses any more: one from long ago, and the shorter one of the list
  await db().collection("transactions").createIndex({ userId: 1, note: 1 }, { name: "from_long_ago" });
  await db().collection("transactions").createIndex({ userId: 1, date: -1 });
});

describe("migrations", () => {
  it("say what they would do, and write nothing", async () => {
    const before = await everything();
    const lines = await run(false);
    expect(await everything()).toBe(before);
    expect(lines[0]).toBe(`${Object.keys(MIGRATIONS).length} of ${Object.keys(MIGRATIONS).length} migrations are new.`);
    expect(lines).toContain("transactions: from_long_ago, userId_1_date_-1");
    expect(lines.at(-1)).toContain("Nothing was written");
  });

  it("do it once, and remember it", async () => {
    await run(true);
    const indexes = (await db().collection("transactions").indexes()).map(({ name }) => name);
    expect(indexes).not.toContain("from_long_ago");
    expect(indexes).not.toContain("userId_1_date_-1");
    expect(indexes).toContain("userId_1_date_-1_createdAt_-1__id_-1");
    expect((await Migration.find().sort({ _id: 1 }).lean()).map(({ _id }) => _id)).toEqual(Object.keys(MIGRATIONS));

    const after = await everything();
    expect(await run(true)).toEqual([`0 of ${Object.keys(MIGRATIONS).length} migrations are new.`]);
    expect(await everything()).toBe(after);
  });

  it.each(Object.entries(MIGRATIONS))("%s can be done twice", async (_name, { apply }) => {
    await apply();
    const after = await everything();
    await apply();
    expect(await everything()).toBe(after);
  });

  it("change no number of the app, which also works before they ran", async () => {
    const numbers = async () => {
      const [wallets, dashboard] = [await api().get("/api/wallets").set(auth(user.token)), await api().get("/api/dashboard").set(auth(user.token))];
      return [wallets.body.data.map(({ balance, available }) => ({ balance, available })), dashboard.body.data];
    };
    const before = await numbers();
    expect(before[0]).toEqual([{ balance: 955000, available: 955000 }]);
    await run(true);
    expect(await numbers()).toEqual(before);
  });

  it("are named by their order", () => {
    const names = Object.keys(MIGRATIONS);
    expect(names).toEqual(names.toSorted());
    names.forEach((name, i) => expect(name).toMatch(new RegExp(`^${String(i + 1).padStart(3, "0")}-[a-z-]+$`)));
  });
});
