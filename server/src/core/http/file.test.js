import { once } from "node:events";
import express from "express";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { log } from "../log.ts";
import { sendFile } from "./file.ts";

// The text of a file goes out while it is being made (a CSV export of many years)

let server;
let address;
const contents = {
  async *whole() {
    yield "one\r\n";
    yield "two\r\n";
  },
  // eslint-disable-next-line require-yield
  async *never() {
    throw new Error("The database is gone");
  },
  async *half() {
    yield "one\r\n".repeat(50_000);
    throw new Error("The database is gone");
  },
  async *endless() {
    for (;;) yield "one\r\n".repeat(50_000);
  },
};

beforeAll(async () => {
  const app = express();
  app.get("/:name", (req, res) => sendFile(res, { filename: "list.csv", type: "text/csv", content: contents[req.params.name]() }));
  app.use((error, _req, res, _next) => res.status(503).json({ message: error.message }));
  server = app.listen(0);
  await once(server, "listening");
  address = `http://localhost:${server.address().port}`;
});
afterAll(() => server.close());

describe("a file that is sent while it is made", () => {
  it("arrives whole, with its name", async () => {
    const answer = await fetch(`${address}/whole`);
    expect(await answer.text()).toBe("one\r\ntwo\r\n");
    expect(answer.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(answer.headers.get("content-disposition")).toBe('attachment; filename="list.csv"');
  });

  it("is a normal error when it breaks before the first line", async () => {
    const answer = await fetch(`${address}/never`);
    expect([answer.status, await answer.json()]).toEqual([503, { message: "The database is gone" }]);
    expect(answer.headers.get("content-disposition")).toBeNull();
  });

  it("fails for the browser too when it breaks in the middle, and says so in the log", async () => {
    const error = vi.spyOn(log, "error").mockImplementation(() => {});
    const answer = await fetch(`${address}/half`);
    await expect(answer.text()).rejects.toThrow();
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it("stops when the browser leaves, without a word", async () => {
    const error = vi.spyOn(log, "error").mockImplementation(() => {});
    const leave = new AbortController();
    const answer = await fetch(`${address}/endless`, { signal: leave.signal });
    await answer.body.getReader().read();
    leave.abort();
    // The server is free again: no request is left open
    await vi.waitFor(async () => {
      const count = await new Promise((resolve, reject) => server.getConnections((problem, number) => (problem ? reject(problem) : resolve(number))));
      expect(count).toBe(0);
    }, 5000);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});
