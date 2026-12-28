// Starts the API for the Playwright tests (npm run start:e2e) and for npm run demo.
// It uses an empty MongoDB in memory instead of Atlas and never reads .env,
// so end-to-end tests can never touch the real database.
import { once } from "node:events";
import { mkdirSync, rmSync } from "node:fs";
import { createServer as createHttpServer } from "node:http";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";

// Other ports, for two runs side by side: E2E_API_PORT and E2E_APP_PORT (client/e2e/helpers/servers.js reads them too)
const PORT = Number(process.env.E2E_API_PORT || 4100);
const APP_PORT = Number(process.env.E2E_APP_PORT || 5174);

process.env.JWT_SECRET = "e2e-secret";
// The build of the app that Playwright serves (vite preview, see client/playwright.config.js)
process.env.CLIENT_URL = `http://localhost:${APP_PORT}`;
// The tests make hundreds of requests from one address, so the rate limits (app.ts) are off
process.env.RATE_LIMIT_OFF = "true";
process.env.LOG_LEVEL ??= "error";

// Another program on this port ends the start here, with "address already in use": it would answer in the place of this
// API, and if it is an older run of it, the files below are its database.
const probe = createServer().listen(PORT);
await once(probe, "listening");
await new Promise((resolve) => probe.close(resolve));

// Playwright on Windows ends this process at once, without the shutdown below, and every database left behind takes
// 200 MB of the disk. So the files always go into the same folder, and it is emptied first.
const dbPath = join(tmpdir(), `ledgerling-e2e-${PORT}`);
rmSync(dbPath, { recursive: true, force: true, maxRetries: 20, retryDelay: 500 });
mkdirSync(dbPath);
// A replica set of one, because only a replica set has transactions (core/db/change.ts). Atlas always is one.
// It has a minute to start, because the usual 10 seconds are not enough on a busy machine.
const database = await MongoMemoryReplSet.create({ replSet: { count: 1 }, instanceOpts: [{ dbPath, launchTimeout: 60_000 }] });
const { connectDatabase } = await import("./core/db/connect.ts");
await connectDatabase(database.getUri("ledgerling"));
// How many commands the database has got so far. `npm run perf` reads it before and after a page opens.
let commands = 0;
mongoose.connection.getClient().on("commandStarted", () => (commands += 1));

// CLIENT_URL is read when the app is made, so everything is loaded after the variables above are set
const { createApp } = await import("./app.ts");
const { setSessionLength } = await import("./core/auth/tokens.ts");
const { startJobs } = await import("./core/jobs/jobs.ts");
const { attachSocket } = await import("./core/events/realtime.ts");
const { keepConnections } = await import("./core/keepAlive.ts");
const { register } = await import("./modules/auth/authService.ts");
const { seedDemo } = await import("./modules/demo/demoSeed.ts");
const { default: User } = await import("./modules/users/User.ts");
setSessionLength(60 * 60);
// A collection cannot be made inside a transaction that others wait for: all of them are there first
await Promise.all(Object.values(mongoose.models).map((model) => model.init()));

// The one admin of the test database, for e2e/admin.spec.js. It exists only here: no route can create an admin.
const { user: admin } = await register({ name: "E2E Admin", email: "admin@e2e.test", password: "secret123" });
await User.updateOne({ _id: admin._id }, { role: "admin" });

// The demo account of the "Try the demo" button, with the same sample data `npm run seed` makes on Atlas.
// The landing page screenshots (client/e2e/screenshots.capture.js) are taken from it.
await seedDemo({ password: "demo-e2e-secret" });

const app = createApp();
const server = createHttpServer((req, res) => (req.url === "/e2e/commands" ? res.end(String(commands)) : app(req, res)));
server.listen(PORT, () => console.info(`E2E API running on http://localhost:${PORT} (in-memory database)`));
keepConnections(server);
attachSocket(server);
// The messages of an admin and a fresh demo are made by the queue
startJobs();

// Playwright stops this process when the tests end; close the database with it
async function shutdown() {
  server.close();
  await mongoose.disconnect();
  await database.stop({ doCleanup: true, force: true });
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
