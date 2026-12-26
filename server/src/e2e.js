// Starts the API for the Playwright tests (npm run start:e2e) and for npm run demo.
// It uses an empty MongoDB in memory instead of Atlas and never reads .env,
// so end-to-end tests can never touch the real database.
import { once } from "node:events";
import { mkdirSync, rmSync } from "node:fs";
import { createServer as createHttpServer } from "node:http";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { MongoMemoryServer } from "mongodb-memory-server";

// Other ports, for two runs side by side: E2E_API_PORT and E2E_APP_PORT (client/e2e/helpers/servers.js reads them too)
const PORT = Number(process.env.E2E_API_PORT || 4100);
const APP_PORT = Number(process.env.E2E_APP_PORT || 5174);

process.env.JWT_SECRET = "e2e-secret";
process.env.JWT_EXPIRES_IN = "1h";
// The build of the app that Playwright serves (vite preview, see client/playwright.config.js)
process.env.CLIENT_URL = `http://localhost:${APP_PORT}`;
// The tests make hundreds of requests from one address, so the rate limits (src/app.js) are off
process.env.RATE_LIMIT_OFF = "true";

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
const mongod = await MongoMemoryServer.create({ instance: { dbPath } });
await mongoose.connect(mongod.getUri(), { monitorCommands: true });
// How many commands the database has got so far. `npm run perf` reads it before and after a page opens.
let commands = 0;
mongoose.connection.getClient().on("commandStarted", () => (commands += 1));

// The one admin of the test database, for e2e/admin.spec.js. It exists only here: no route can create an admin.
const { default: User } = await import("./models/User.js");
const { createDefaultCategories } = await import("./services/categoryService.js");
const admin = await User.create({
  name: "E2E Admin",
  email: "admin@e2e.test",
  passwordHash: await bcrypt.hash("secret123", 10),
  role: "admin",
});
await createDefaultCategories(admin._id);

// The demo account of the "Try the demo" button, with the same sample data `npm run seed` makes on Atlas.
// The landing page screenshots (client/e2e/screenshots.capture.js) are taken from it.
const { seedDemo } = await import("./services/demoSeedService.js");
await seedDemo({ password: "demo-e2e-secret" });

// app.js reads CLIENT_URL when it is loaded, so it is imported after the variables above are set
const { default: app } = await import("./app.js");
const { attachSocket } = await import("./services/realtimeService.js");

const server = createHttpServer((req, res) => (req.url === "/e2e/commands" ? res.end(String(commands)) : app(req, res)));
server.listen(PORT, () => console.info(`E2E API running on http://localhost:${PORT} (in-memory database)`));
attachSocket(server);

// Playwright stops this process when the tests end; close the database with it
async function shutdown() {
  server.close();
  await mongoose.disconnect();
  await mongod.stop({ doCleanup: true, force: true });
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
