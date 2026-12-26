import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";
import type { mongo } from "mongoose";
import { log } from "../log.ts";

// One line for every request: which route, how long, how many commands it sent to MongoDB. The id is in the answer too
// (X-Request-Id), so a problem that somebody reports can be found in the log.

interface Trace {
  requestId: string;
  commands: number;
}
const current = new AsyncLocalStorage<Trace>();

export const requestId = () => current.getStore()?.requestId;

// The driver tells of each command in the context of the request that sent it (monitorCommands: true)
export function countCommands(client: mongo.MongoClient) {
  client.on("commandStarted", () => {
    const trace = current.getStore();
    if (trace) trace.commands += 1;
  });
}

const SLOW_MS = 1000;

export const requestLog: RequestHandler = (req, res, next) => {
  const started = performance.now();
  const trace: Trace = { requestId: randomUUID(), commands: 0 };
  res.set("X-Request-Id", trace.requestId);
  res.on("close", () => {
    const ms = Math.round(performance.now() - started);
    // The pattern of the route, not the address: that one has ids and what was searched for
    const route = req.route ? `${req.baseUrl}${req.route.path === "/" ? "" : req.route.path}` : "(none)";
    const line = { requestId: trace.requestId, method: req.method, route, status: res.statusCode, ms, commands: trace.commands, sent: res.writableFinished };
    if (res.statusCode >= 500) log.error(line, "request failed");
    else if (ms > SLOW_MS) log.warn(line, "slow request");
    else log.info(line, "request");
  });
  current.run(trace, next);
};
