import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import { httpError, invalidToken } from "../utils/httpError.js";
import { isDemoEmail } from "../utils/demo.js";
import { DEFAULT_LANGUAGE, headerLanguage } from "../utils/languages.js";
import { accounts } from "../utils/memory.js";
import { DATA_VERSION, upgradeAccount } from "../services/upgradeService.js";

// What the checks below need to know of an account. It is remembered for a minute, because every request asks for it;
// models/User.js forgets it as soon as the account changes.
const findAccount = (id) =>
  accounts.get(id, () => User.findById(id).select("tokenVersion role status email dataVersion preferences.language").lean());

// Checks a token and returns who it belongs to: { id, role, isDemo, language, dataVersion }. Throws a 401 error when it
// is not valid. The signature is checked with JWT_SECRET, then the user is read from the database to compare the token
// version ("tv" in the token vs User.tokenVersion). Changing the password or "log out of all devices" raises the version,
// so every older token stops working at once. A deleted user is refused the same way.
// A disabled account is refused too (disabling also raises the version, this is the safety net).
// The id comes from the token (never from the request body) and the role from the database: a role that scripts/make-admin.js
// has changed applies after the next login, or within a minute. language is the one saved on the account, or null.
// Used by requireAuth below and by the socket handshake (services/realtimeService.js).
export async function authenticateToken(token) {
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    // Wrong signature, malformed or expired token
    throw invalidToken();
  }

  const user = mongoose.isValidObjectId(payload.sub) ? await findAccount(payload.sub) : null;
  // A token made before tokenVersion existed has no "tv"; it counts as version 0
  if (!user || user.status === "disabled" || (payload.tv ?? 0) !== (user.tokenVersion ?? 0)) {
    throw invalidToken();
  }

  const isDemo = isDemoEmail(user.email);
  return {
    id: payload.sub,
    role: user.role ?? "user",
    isDemo,
    // The demo account belongs to all its visitors at once: each has the language of their own device
    language: isDemo ? null : (user.preferences?.language ?? null),
    dataVersion: user.dataVersion ?? 0,
  };
}

// Protects a route: the client must send "Authorization: Bearer <token>". On success, req.user = { id, role, isDemo,
// language }. language is the one the account saved, else the one the app shows on this device (X-Language), else
// English: the new default categories and the notes of the savings lines are written in it.
// An account made by an older version of the app is brought up to date here, once, before its first request goes on. The
// upgrade names new categories, so it waits for a request that says its language: the copy of the app a browser still has
// from before the update does not, and needs none of the new data.
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    throw httpError(401, "Not authorized, token missing", "TOKEN_MISSING");
  }

  const { dataVersion, ...user } = await authenticateToken(token);
  const language = user.language ?? headerLanguage(req);
  if (dataVersion < DATA_VERSION && language) await upgradeAccount(user.id, language);
  user.language = language ?? DEFAULT_LANGUAGE;
  req.user = user;
  next();
}
