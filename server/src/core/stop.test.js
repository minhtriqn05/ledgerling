import { once } from "node:events";
import { createServer } from "node:http";
import mongoose from "mongoose";
import { afterEach, expect, it, vi } from "vitest";
import { attachSocket } from "./events/realtime.ts";
import { addJob, onJob, startJobs } from "./jobs/jobs.ts";
import { stopWell } from "./stop.ts";

afterEach(() => vi.restoreAllMocks());

// Render replaces the server with every deploy, in the middle of the day
it("lets nobody new in, answers who is being served, finishes the job that is running, and only then leaves the database", async () => {
  const seen = [];
  const disconnect = vi.spyOn(mongoose, "disconnect").mockImplementation(async () => seen.push("database"));
  let answer;
  const server = createServer((_req, res) => (answer = () => (seen.push("answer"), res.end("saved")))).listen(0);
  attachSocket(server);
  await once(server, "listening");
  const address = `http://localhost:${server.address().port}/api/transactions`;

  let finish;
  onJob("check-ledgers", () => new Promise((resolve) => (finish = () => (seen.push("job"), resolve()))));
  startJobs();
  await addJob("check-ledgers", { userId: "a" }, "a");
  const served = fetch(address);
  await vi.waitFor(() => expect([answer, finish]).toEqual([expect.any(Function), expect.any(Function)]), { timeout: 10_000 });

  const stopped = stopWell();
  await vi.waitFor(() => expect(fetch(address)).rejects.toThrow(), { timeout: 10_000 });
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(disconnect).not.toHaveBeenCalled();

  answer();
  expect(await (await served).text()).toBe("saved");
  finish();
  await stopped;
  expect(seen).toEqual(["answer", "job", "database"]);
});
