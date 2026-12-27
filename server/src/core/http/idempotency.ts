import { createHash } from "node:crypto";
import type { Request, Response } from "express";
import { fail } from "../errors.ts";
import KeptAnswer, { type KeptAnswerDoc } from "./KeptAnswer.ts";

// A request that is sent again because its answer got lost must not save anything twice. The app gives every POST a key of its
// own (the Idempotency-Key header); the answer is remembered for a day, in the same transaction as what the request saved, and
// the second request gets it again.

const KEY_REGEX = /^[\w-]{8,100}$/;

export function keyOf(req: Request): string | null {
  const key = req.get("Idempotency-Key");
  if (key === undefined || req.method !== "POST") return null;
  if (!KEY_REGEX.test(key)) throw fail("IDEMPOTENCY_KEY_INVALID", "Idempotency-Key must be 8 to 100 letters, digits, - or _");
  return key;
}

const askedBy = (req: Request) => createHash("sha256").update(`${req.originalUrl}\n${JSON.stringify(req.body ?? null)}`).digest("base64url");

// The answer this key already got, or null. Inside the change of the user, so two requests that arrive together cannot both
// find nothing.
export async function findAnswer(userId: string, key: string, req: Request): Promise<KeptAnswerDoc | null> {
  const kept = await KeptAnswer.findOne({ userId, key }).lean<KeptAnswerDoc>();
  if (kept && kept.asked !== askedBy(req)) throw fail("IDEMPOTENCY_KEY_REUSED", "This Idempotency-Key was used for another request");
  return kept;
}

export const keepAnswer = (userId: string, key: string, req: Request, status: number, answer: unknown) =>
  KeptAnswer.create({ userId, key, asked: askedBy(req), status, answer: JSON.stringify(answer) });

export function sendAgain(res: Response, { status, answer }: KeptAnswerDoc) {
  res.status(status).set("Idempotent-Replayed", "true").type("json").send(answer);
}
