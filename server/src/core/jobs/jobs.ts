import { onceSaved } from "../db/change.ts";
import { log } from "../log.ts";
import Job, { type JobDoc } from "./Job.ts";

// A small queue in MongoDB. One job at a time: the server has a tenth of a processor, and the people come first.
// Nothing asks the database again and again: a new job wakes the queue, and a job for later sets an alarm.

export interface Jobs {
  // modules/ledger/ledgerJobs.ts
  "check-ledgers": Record<string, never>;
  // modules/admin/siteService.ts
  announce: { title: string; text: string; key: string };
  "refresh-demo": Record<string, never>;
  // modules/push/pushSender.ts. Without a notification it is a test. until: after this moment it is not sent any more
  push: { device: string; notification?: string; until: number };
}
type JobType = keyof Jobs;
type Handler<Type extends JobType> = (data: Jobs[Type]) => Promise<unknown>;

const handlers = new Map<string, Handler<never>>();
export function onJob<Type extends JobType>(type: Type, handler: Handler<Type>) {
  handlers.set(type, handler as Handler<never>);
}

const LEASE_MS = 5 * 60 * 1000;
const MOST_TRIES = 5;
const FIRST_PAUSE_MS = 10 * 1000;

let isOn = false;
let isWorking = false;
let working = Promise.resolve();
// Somebody called while the queue was at work: it looks once more before it rests, or a job added in that moment would wait
// for the next one
let isCalled = false;
let alarm: NodeJS.Timeout | undefined;

// key: the same work is not added twice while it is still waiting. Inside a change it is added with it, or not at all.
export async function addJob<Type extends JobType>(type: Type, data: Jobs[Type], key: string, runAt = new Date()) {
  await Job.updateOne({ key, state: "waiting" }, { $setOnInsert: { type, data, runAt } }, { upsert: true });
  onceSaved(work);
}

// The next one that may start, now taken
function take(): Promise<JobDoc | null> {
  const now = new Date();
  return Job.findOneAndUpdate(
    { $or: [{ state: "waiting", runAt: { $lte: now } }, { state: "running", leasedUntil: { $lte: now } }] },
    { $set: { state: "running", leasedUntil: new Date(now.getTime() + LEASE_MS) }, $inc: { tries: 1 } },
    { sort: { runAt: 1 }, returnDocument: "after" }
  ).lean<JobDoc>();
}

async function run({ _id, type, data, tries }: JobDoc) {
  try {
    // One that took its server down with it every time
    if (tries > MOST_TRIES) throw new Error("It never came to an end");
    const handler = handlers.get(type);
    if (!handler) throw new Error(`Nobody knows how to do "${type}"`);
    await handler(data as never);
    await Job.updateOne({ _id }, { $set: { state: "done", doneAt: new Date() } });
  } catch (error) {
    const isOver = tries >= MOST_TRIES;
    log[isOver ? "error" : "warn"]({ err: error, job: type, tries }, isOver ? "A job was given up" : "A job failed and is tried again");
    // 10 s, 20 s, 40 s ...
    const runAt = new Date(Date.now() + FIRST_PAUSE_MS * 2 ** (tries - 1));
    await Job.updateOne({ _id }, { $set: { state: isOver ? "failed" : "waiting", runAt, error: (error as Error).message } });
  }
}

const NOT_BEFORE_MS = 1000;
function wakeAt(time: number) {
  clearTimeout(alarm);
  alarm = setTimeout(work, Math.max(time - Date.now(), NOT_BEFORE_MS)).unref();
}

// For the next one that waits, or for the moment when the time of another server is up
async function setAlarm() {
  const waiting = await Job.findOne({ state: "waiting" }).sort({ runAt: 1 }).select("runAt").lean();
  const running = await Job.findOne({ state: "running" }).sort({ leasedUntil: 1 }).select("leasedUntil").lean();
  const times = [waiting?.runAt, running?.leasedUntil].filter((time) => time instanceof Date).map((time) => time.getTime());
  if (times.length > 0 && isOn) wakeAt(Math.min(...times));
}

function work() {
  isCalled = true;
  if (!isWorking) working = workUntilDone();
}

const AFTER_AN_ERROR_MS = 60 * 1000;
async function workUntilDone() {
  isWorking = true;
  try {
    while (isOn && isCalled) {
      isCalled = false;
      for (let job = await take(); job; job = isOn ? await take() : null) await run(job);
      await setAlarm();
    }
  } catch (error) {
    log.error({ err: error }, "The queue of jobs had to stop");
    if (isOn) wakeAt(Date.now() + AFTER_AN_ERROR_MS);
  } finally {
    isWorking = false;
  }
}

export function startJobs() {
  isOn = true;
  work();
}

// Nothing new is started. The promise is done when the job that is running is.
export function stopJobs(): Promise<void> {
  isOn = false;
  clearTimeout(alarm);
  return working;
}
