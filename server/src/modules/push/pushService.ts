import type { z } from "zod";
import { fail } from "../../core/errors.ts";
import { addJob } from "../../core/jobs/jobs.ts";
import User from "../users/User.ts";
import PushDevice from "./PushDevice.ts";
import { pushKeys } from "./pushKeys.ts";
import { LATE_MS } from "./pushSender.ts";
import type { newDevice } from "./pushSchema.ts";

export const MOST_DEVICES = 10;
const notFound = () => fail("DEVICE_NOT_FOUND", "Device not found");

export const publicKeyOf = async () => ({ publicKey: (await pushKeys()).publicKey });

// The app says it each time it is opened, so a device that was lost on the way is there again.
// The eleventh device takes the place of the one that has not been used for the longest time.
export async function saveDevice(userId: string, { endpoint, ...device }: z.output<typeof newDevice>) {
  const user = await User.findById(userId).select("tokenVersion").lean();
  const saved = await PushDevice.findOneAndUpdate(
    { endpoint },
    { $set: { ...device, userId, session: user?.tokenVersion ?? 0, seenAt: new Date() } },
    { upsert: true, returnDocument: "after" }
  );
  const tooMany = await PushDevice.find({ userId }).sort({ seenAt: -1 }).skip(MOST_DEVICES).select("_id").lean();
  if (tooMany.length > 0) await PushDevice.deleteMany({ _id: { $in: tooMany.map(({ _id }) => _id) } });
  return { _id: saved.id as string, name: saved.name };
}

export async function removeDevice(userId: string, id: string) {
  const { deletedCount } = await PushDevice.deleteOne({ _id: id, userId });
  if (deletedCount === 0) throw notFound();
  return { _id: id };
}

// A real message to the device that asks. Pressed again and again, it sends one every few seconds.
const TEST_PAUSE_MS = 5000;
export async function testDevice(userId: string, id: string) {
  const device = await PushDevice.findOne({ _id: id, userId }).select("testedAt").lean();
  if (!device) throw notFound();
  const now = Date.now();
  if (!device.testedAt || now - device.testedAt.getTime() >= TEST_PAUSE_MS) {
    await PushDevice.updateOne({ _id: id }, { testedAt: new Date(now) });
    await addJob("push", { device: id, until: now + LATE_MS }, `push test ${id}`);
  }
  return { sent: true as const };
}
