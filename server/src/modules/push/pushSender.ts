import { sendNotification } from "web-push";
import { openDevices } from "../../core/events/realtime.ts";
import { when } from "../../core/events/events.ts";
import { addJob, onJob } from "../../core/jobs/jobs.ts";
import { REPO_URL } from "../../core/links.ts";
import { log } from "../../core/log.ts";
import { afterTheNight } from "../../core/time/night.ts";
import Notification from "../notifications/Notification.ts";
import { isSwitchedOn } from "../notifications/switches.ts";
import User from "../users/User.ts";
import PushDevice, { type PushDeviceDoc } from "./PushDevice.ts";
import { pushKeys } from "./pushKeys.ts";
import { testText, textOf } from "./pushTexts.ts";

// Every notification of the app (notifications/notify.ts) also goes out to the devices of its user. Each device is a job of its own
// (core/jobs/jobs.ts): one that cannot be reached is tried again alone, and what caused the notification never waits for it.

// A message that is later than this says nothing new any more
export const LATE_MS = 3 * 60 * 60 * 1000;
const TIMEOUT_MS = 10 * 1000;

when("notified", async (userId, { id }) => {
  const devices = await PushDevice.find({ userId }).select("_id").lean();
  if (devices.length === 0) return;
  const user = await User.findById(userId).select("preferences").lean();
  const now = new Date();
  const runAt = isSwitchedOn(user?.preferences, "quiet") ? afterTheNight(now) : now;
  for (const { _id } of devices) {
    await addJob("push", { device: String(_id), notification: id, until: runAt.getTime() + LATE_MS }, `push ${id} ${String(_id)}`, runAt);
  }
});

const messageFor = async ({ userId, language }: PushDeviceDoc, id?: string) => {
  if (!id) return { ...testText(language), link: "/notifications", tag: "test" };
  const notification = await Notification.findOne({ _id: id, userId }).lean();
  // Read or deleted in the meantime
  if (!notification || notification.read) return null;
  return { ...textOf(notification, language), link: notification.link, tag: id };
};

// It is signed out by now (its token version is an older one), or its account is closed
async function isSignedOut({ userId, session }: PushDeviceDoc) {
  const user = await User.findById(userId).select("tokenVersion status").lean();
  return !user || user.status === "disabled" || (user.tokenVersion ?? 0) !== session;
}

// The device has taken its yes back, or the app is gone from it
const GONE = new Set([404, 410]);
const isWorthAnotherTry = (status?: number) => status === undefined || status === 429 || status >= 500;

async function send({ _id, endpoint, keys }: PushDeviceDoc, message: object) {
  const { publicKey, privateKey } = await pushKeys();
  try {
    await sendNotification({ endpoint, keys: keys! }, JSON.stringify(message), {
      vapidDetails: { subject: REPO_URL, publicKey, privateKey },
      TTL: LATE_MS / 1000,
      timeout: TIMEOUT_MS,
      urgency: "high",
    });
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    if (status && GONE.has(status)) await PushDevice.deleteOne({ _id });
    else if (isWorthAnotherTry(status)) throw error;
    else log.warn({ status }, "A push service refused a message");
  }
}

onJob("push", async ({ device: id, notification, until }) => {
  if (Date.now() > until) return;
  const device = await PushDevice.findById(id).lean<PushDeviceDoc>();
  if (!device) return;
  if (await isSignedOut(device)) {
    await PushDevice.deleteOne({ _id: id });
    return;
  }
  // Somebody has the app in front of them there and sees it already
  if (notification && openDevices(String(device.userId)).has(id)) return;
  const message = await messageFor(device, notification);
  if (message) await send(device, message);
});
