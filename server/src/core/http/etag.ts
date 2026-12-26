import type { Request, Response } from "express";
import { buildName } from "../build.ts";
import AccountState from "../db/AccountState.ts";
import { todayInVietnam } from "../time/month.ts";
import type { SignedIn } from "./route.ts";

// "Nothing has changed since you asked": 304 without asking the database for the data. What a user gets to see depends on
// their data (its version is the number of their writes), on the day, on their language and on the version of this server. The
// end of the id is there so that the answer of one account can never pass for that of another one.
// The app keeps the ETag next to the answer in its own memory and sends it back. The browser keeps nothing (no-store): its
// own cache would still have the amounts after a log out, and no page can empty it.

// Read before the data: when something is saved in between, the answer is newer than its ETag and is asked for again. The
// other way round it would stay old.
export async function etagFor({ id, language }: SignedIn): Promise<string> {
  const state = await AccountState.findById(id).select("seq").lean();
  return `"${id.slice(-6)}-${state?.seq ?? 0}-${todayInVietnam()}-${language}-${buildName()}"`;
}

// Sets the ETag of the answer. True: the client has exactly this already, and the 304 is sent.
export function sendUnchanged(etag: string, req: Request, res: Response): boolean {
  res.set("ETag", etag);
  if (req.get("If-None-Match") !== etag) return false;
  res.status(304).end();
  return true;
}
