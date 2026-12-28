import type { RequestHandler } from "express";
import mongoose from "mongoose";
import { isDemoEmail } from "../../modules/demo/demoAccount.ts";
import { isLedgerReady, rebuildLedger } from "../../modules/ledger/ledger.ts";
import User from "../../modules/users/User.ts";
import { DATA_VERSION, upgradeAccount } from "../../modules/users/upgradeService.ts";
import { fail } from "../errors.ts";
import type { SignedIn } from "../http/route.ts";
import { DEFAULT_LANGUAGE, headerLanguage, type Language } from "../languages.ts";
import { todayInVietnam } from "../time/month.ts";
import { accounts, type Account } from "./accounts.ts";
import { isDayOld, readToken, signToken } from "./tokens.ts";

// A token that is wrong, expired or older than a password change, and one whose account is gone
export const invalidToken = () => fail("TOKEN_INVALID", "Not authorized, invalid token");

// Requests that arrive together share this one. An account from before the ledger existed gets its sums here, once.
async function loadAccount(id: string): Promise<Account | null> {
  const account = await User.findById(id).select("email role status tokenVersion dataVersion seenOn preferences.language").lean<Account>();
  if (account && !(await isLedgerReady(id))) await rebuildLedger(id);
  return account;
}

interface TokenOwner extends Omit<SignedIn, "language"> {
  language: Language | null;
  dataVersion: number;
  // For a token that is older than a day: the one that takes its place
  newToken: string | null;
}

// Once a day and not with every request. Not a change of the account, nothing somebody looks at depends on it: so it goes past the
// model, which would forget what was just read.
async function noteVisit(id: string, account: Account) {
  const today = todayInVietnam();
  if (account.seenOn === today) return;
  account.seenOn = today;
  await User.collection.updateOne({ _id: new mongoose.Types.ObjectId(id) }, { $set: { seenOn: today } });
}

// Checks a token and returns who it belongs to, or throws a 401. The signature is checked first, then the account: changing
// the password or "log out of all devices" raises its token version, so every older token stops working at once. A deleted
// user is refused the same way, and a disabled one too (disabling also raises the version, this is the safety net).
// The role comes from the database: one that scripts/make-admin.ts has changed applies within a minute.
// Used by requireAuth below and by the socket handshake (core/events/realtime.ts).
export async function authenticateToken(token: string): Promise<TokenOwner> {
  const payload = readToken(token);
  const account = payload && mongoose.isValidObjectId(payload.id) ? await accounts.get(payload.id, () => loadAccount(payload.id)) : null;
  if (!payload || !account || account.status === "disabled" || payload.version !== (account.tokenVersion ?? 0)) throw invalidToken();

  await noteVisit(payload.id, account);
  const isDemo = isDemoEmail(account.email);
  return {
    id: payload.id,
    role: account.role ?? "user",
    isDemo,
    // The demo account belongs to all its visitors at once: each has the language of their own device
    language: isDemo ? null : (account.preferences?.language ?? null),
    dataVersion: account.dataVersion ?? 0,
    newToken: isDayOld(payload) ? signToken({ _id: payload.id, tokenVersion: payload.version }) : null,
  };
}

// The client sends "Authorization: Bearer <token>". On success, req.user says who asks. language is the one the account
// saved, else the one the app shows on this device (X-Language), else English: the new default categories and the notes of
// the savings lines are written in it.
// An account made by an older version of the app is brought up to date here, once, before its first request goes on. The
// upgrade names new categories, so it waits for a request that says its language: the copy of the app a browser still has
// from before the update does not, and needs none of the new data.
export const requireAuth: RequestHandler = async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization ?? "").split(" ");
  if (scheme !== "Bearer" || !token) throw fail("TOKEN_MISSING", "Not authorized, token missing");

  const { dataVersion, language: saved, newToken, ...owner } = await authenticateToken(token);
  // The app keeps it instead of the one it has (client/src/api/client.ts)
  if (newToken) res.set("X-New-Token", newToken);
  const language = saved ?? headerLanguage(req);
  if (dataVersion < DATA_VERSION && language) await upgradeAccount(owner.id, language);
  req.user = { ...owner, language: language ?? DEFAULT_LANGUAGE };
  next();
};
