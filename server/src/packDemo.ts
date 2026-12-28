// Writes what "Try the demo" shows before the server is awake (npm run demo:pack): client/public/demo/01.json to 31.json, one for
// each day of a month, because the demo account is filled up to today and never later. The client takes the one of today and moves
// its months (client/src/demo/packedDemo.ts).
// It runs the real seed and asks the real API, in a database in memory. It never reads .env. Run it again after a change of the demo
// data or of an answer the Dashboard shows; a test of the client says when one of them does not fit any more.
import { once } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";

const OUT = new URL("../../client/public/demo/", import.meta.url);
// A month with 31 days, so every day of any month is there
const MONTH = "2026-10";
const DAYS = 31;

process.env.JWT_SECRET = "pack-secret";
process.env.CLIENT_URL = "http://localhost";
process.env.RATE_LIMIT_OFF = "true";
process.env.LOG_LEVEL ??= "error";

// The seed and the API ask what day it is. Here it is the day that is being packed.
const RealDate = Date;
let shift = 0;
// It keeps the name, by which mongoose knows the type of a field
globalThis.Date = class Date extends RealDate {
  constructor(...given: []) {
    super(...((given.length > 0 ? given : [RealDate.now() + shift]) as []));
  }
  static override now() {
    return RealDate.now() + shift;
  }
} as DateConstructor;

const database = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
const { connectDatabase } = await import("./core/db/connect.ts");
await connectDatabase(database.getUri("ledgerling"));
const { createApp } = await import("./app.ts");
const { setSessionLength } = await import("./core/auth/tokens.ts");
setSessionLength(60 * 60);
const { seedDemo } = await import("./modules/demo/demoSeed.ts");
await Promise.all(Object.values(mongoose.models).map((model) => model.init()));

const server = createApp().listen(0);
await once(server, "listening");
const address = `http://localhost:${(server.address() as AddressInfo).port}/api`;

async function ask(path: string, token?: string) {
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  const response = await fetch(address + path, { method: token ? "GET" : "POST", headers });
  if (!response.ok) throw new Error(`${path} answered ${response.status}: ${await response.text()}`);
  return (await response.json()) as { data: { token: string; user: unknown }; meta?: unknown };
}

mkdirSync(OUT, { recursive: true });
let largest = 0;
for (let day = 1; day <= DAYS; day += 1) {
  const name = String(day).padStart(2, "0");
  // Eight in the evening in Vietnam: everything of that day has happened
  shift = RealDate.parse(`${MONTH}-${name}T13:00:00Z`) - RealDate.now();
  await seedDemo({ password: "demo-pack-secret" });
  const { data: session, meta } = await ask("/auth/demo");
  const { data: dashboard } = await ask(`/dashboard?month=${MONTH}`, session.token);
  const { data: lookups } = await ask("/lookups?lists=categories,templates,tags", session.token);
  const text = JSON.stringify({ month: MONTH, user: session.user, meta, dashboard, lookups });
  writeFileSync(new URL(`${name}.json`, OUT), `${text}\n`);
  largest = Math.max(largest, text.length);
}
console.info(`Packed ${DAYS} days, at most ${Math.round(largest / 1024)} kB each`);

server.close();
await mongoose.disconnect();
await database.stop({ doCleanup: true, force: true });
process.exit(0);
