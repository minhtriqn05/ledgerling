import mongoose from "mongoose";
import { afterEach, expect, it, vi } from "vitest";
import { api, auth, findCategory, fundCash, registerUser } from "../../../tests/helpers.js";
import Job from "../../core/jobs/Job.ts";
import { startJobs, stopJobs } from "../../core/jobs/jobs.ts";
import { queueLedgerCheck } from "./ledgerJobs.ts";

afterEach(() => vi.useRealTimers());

const balanceOf = async ({ token }) => (await api().get("/api/wallets").set(auth(token))).body.data[0].balance;

it("a new build compares the sums of every account once, some minutes after its start", async () => {
  const user = await registerUser();
  const other = await registerUser();
  for (const { token } of [user, other]) await fundCash(token, 1000000);
  const food = await findCategory(user.token, "Food");
  await api().post("/api/transactions").set(auth(user.token)).send({ categoryId: food._id, amount: 45000 }).expect(201);

  // During a deploy the server before this one saves a transaction and knows nothing of the kept sums
  const [saved] = await mongoose.connection.db.collection("transactions").find().toArray();
  await mongoose.connection.db.collection("transactions").insertOne({ ...saved, _id: new mongoose.Types.ObjectId(), amount: 5000 });
  expect(await balanceOf(user)).toBe(955000);

  await queueLedgerCheck("abc123");
  await queueLedgerCheck("abc123");
  expect(await Job.countDocuments()).toBe(1);
  startJobs();
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect((await Job.findOne()).state).toBe("waiting");

  await stopJobs();
  vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 11 * 60 * 1000 });
  startJobs();
  await vi.waitFor(async () => expect((await Job.findOne()).state).toBe("done"), { timeout: 10_000 });
  await stopJobs();
  expect(await balanceOf(user)).toBe(950000);
  expect(await balanceOf(other)).toBe(1000000);

  // The server starts many times a day, and each build does it once
  await queueLedgerCheck("abc123");
  expect(await Job.countDocuments()).toBe(1);
  await queueLedgerCheck("def456");
  expect(await Job.countDocuments()).toBe(2);
});
