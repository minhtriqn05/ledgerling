import { generateVAPIDKeys } from "web-push";
import { seal, unseal } from "../../core/auth/seal.ts";
import { createMemory } from "../../core/memory.ts";
import PushDevice from "./PushDevice.ts";
import PushKey from "./PushKey.ts";

// The keys are made the first time somebody asks for them, so there is nothing to set up. They must stay the same: a phone only
// takes messages from the server it said yes to.

const PURPOSE = "web push";
interface Pair {
  publicKey: string;
  privateKey: string;
}

async function readPair(): Promise<Pair | null> {
  const kept = await PushKey.findById("vapid").lean();
  const privateKey = kept && unseal(kept.privateKey, PURPOSE);
  return privateKey ? { publicKey: kept.publicKey, privateKey } : null;
}

async function makePair(): Promise<Pair> {
  const made = generateVAPIDKeys();
  const pair = { publicKey: made.publicKey, privateKey: seal(made.privateKey, PURPOSE) };
  // JWT_SECRET is another one now: the old pair cannot be read any more, and the phones that said yes to it hear nothing. They
  // say it again the next time the app is opened on them.
  const lost = await PushKey.deleteOne({ _id: "vapid" });
  if (lost.deletedCount > 0) await PushDevice.deleteMany({});
  // Another server may be doing the same at this moment: the first one is right
  await PushKey.updateOne({ _id: "vapid" }, { $setOnInsert: pair }, { upsert: true });
  return (await readPair())!;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const memory = createMemory<Pair>(DAY_MS);
export const pushKeys = () => memory.get("pair", async () => (await readPair()) ?? makePair());
export const forgetPushKeys = () => memory.clear();
