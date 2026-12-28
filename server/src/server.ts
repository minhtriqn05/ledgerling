import "dotenv/config";
import type { Server } from "node:http";
import { createApp } from "./app.ts";
import { buildName } from "./core/build.ts";
import { connectDatabase } from "./core/db/connect.ts";
import { envProblems } from "./core/env.ts";
import { handleLeftOver } from "./core/events/events.ts";
import { attachSocket } from "./core/events/realtime.ts";
import { startReminders } from "./modules/reminders/reminders.ts";
import { startJobs } from "./core/jobs/jobs.ts";
import { keepConnections } from "./core/keepAlive.ts";
import { log } from "./core/log.ts";
import { stopWell } from "./core/stop.ts";
import { DEMO_EMAIL } from "./modules/demo/demoAccount.ts";
import { queueLedgerCheck } from "./modules/ledger/ledgerJobs.ts";
import User from "./modules/users/User.ts";

const PORT = Number(process.env.PORT) || 4000;

// The reason goes out before the process ends, in words that say what to do (Render > Logs)
function giveUp(message: string): never {
  console.error(message);
  process.exit(1);
}

async function warnWithoutDemo() {
  if (await User.exists({ email: DEMO_EMAIL })) return;
  log.warn(`The demo account (${DEMO_EMAIL}) is not in this database: "Try the demo" will answer 503. Run "npm run seed" (see README).`);
}

// Render sends SIGTERM before it replaces this server with a new deploy, and ends it 30 seconds later
const LONGEST_GOODBYE_MS = 20 * 1000;
function closeWell(exitCode = 0) {
  let closing = false;
  return async () => {
    if (closing) return;
    closing = true;
    setTimeout(() => process.exit(exitCode || 1), LONGEST_GOODBYE_MS).unref();
    await stopWell();
    process.exit(exitCode);
  };
}

async function start(): Promise<Server> {
  // A variable the server cannot work without stops it at once, with its name
  const problems = envProblems(process.env);
  if (problems.length > 0) {
    giveUp(`The server cannot start:\n- ${problems.join("\n- ")}\nSet them in server/.env (see .env.example) or in Render > Environment.`);
  }
  await connectDatabase(process.env.MONGODB_URI!).catch((error: Error) => giveUp(`MongoDB connection failed: ${error.message}`));

  const server = createApp().listen(PORT, (error) => {
    if (error) giveUp(`The server cannot use port ${PORT}: ${error.message}`);
    log.info(`Server running on http://localhost:${PORT}`);
  });
  keepConnections(server);
  // The real-time news shares the port of the API
  attachSocket(server);
  return server;
}

// A mistake nobody caught: what the memory of this process holds cannot be trusted any more. It is written down, the open
// requests get their answers, and Render starts a new one.
for (const event of ["uncaughtException", "unhandledRejection"] as const) {
  process.on(event, (error) => {
    log.fatal({ err: error }, event);
    void closeWell(1)();
  });
}

await start();
process.once("SIGTERM", closeWell());
process.once("SIGINT", closeWell());

// What the server before this one could not finish, once everybody can be served
startJobs();
startReminders();
await Promise.all([handleLeftOver(), queueLedgerCheck(buildName()), warnWithoutDemo()]).catch((error: unknown) => log.warn({ err: error }, "The start could not be finished"));
