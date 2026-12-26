import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { createDefaultCategories } from "./categoryService.js";
import { ensureDefaultWallet } from "./walletService.js";
import { DATA_VERSION } from "./upgradeService.js";
import { httpError } from "../utils/httpError.js";
import { DEMO_EMAIL } from "../utils/demo.js";
import { randomPresetAvatar } from "../utils/avatars.js";
import { DEFAULT_LANGUAGE } from "../utils/languages.js";

const SALT_ROUNDS = 10;
// Compared with when the email has no account, so that login takes as long as a wrong password: a quicker answer
// would tell an attacker which emails are registered
const UNKNOWN_USER_HASH = bcrypt.hashSync("no account has this password", SALT_ROUNDS);

// The token says who the user is (sub = subject) and which token version it belongs to (tv).
// It is signed, not encrypted: never put secrets in it.
export function signToken(user) {
  return jwt.sign({ sub: String(user._id), tv: user.tokenVersion ?? 0 }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
}

// `language`: the language of the app the person signs up in, which names the default categories and the Cash wallet
export async function register({ name, email, password, language = DEFAULT_LANGUAGE }) {
  // Friendly message first; the unique index on email is the safety net if two requests race
  const existing = await User.exists({ email });
  if (existing) throw httpError(409, "Email is already registered", "EMAIL_TAKEN");

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  // A new account is up to date: it never needs the upgrade of older accounts (services/upgradeService.js)
  const user = await User.create({ name, email, passwordHash, avatar: randomPresetAvatar(), dataVersion: DATA_VERSION });
  // Every new account starts with a ready-made set of categories and one wallet
  await createDefaultCategories(user._id, language);
  await ensureDefaultWallet(user._id, language);

  return { token: signToken(user), user };
}

export async function getCurrentUser(userId) {
  // A valid token can outlive its account (e.g. the user was deleted), so check the database
  const user = await User.findById(userId);
  if (!user) throw httpError(401, "Not authorized, invalid token", "TOKEN_INVALID");
  return user;
}

export async function login({ email, password }) {
  const user = await User.findOne({ email });
  // Same message (and the same work) for an unknown email and a wrong password, so nobody can learn which emails exist
  const matches = await bcrypt.compare(password, user?.passwordHash ?? UNKNOWN_USER_HASH);
  if (!user || !matches) throw httpError(401, "Invalid email or password", "INVALID_CREDENTIALS");
  // Checked after the password, so only the owner of the account learns that it was disabled
  if (user.status === "disabled") throw httpError(403, "Account disabled", "ACCOUNT_DISABLED");

  return { token: signToken(user), user };
}

// Raises the token version: every token made before (on every device) stops working.
// The device that asked gets a new token, so it stays signed in.
export async function logoutAll(userId) {
  const user = await User.findByIdAndUpdate(userId, { $inc: { tokenVersion: 1 } }, { returnDocument: "after" });
  if (!user) throw httpError(401, "Not authorized, invalid token", "TOKEN_INVALID");
  return { token: signToken(user), user };
}

// "Try the demo": signs in as the demo user without a password. The account is made by `npm run seed`;
// until then (or after someone deleted it) there is nothing to sign in to.
export async function loginDemo() {
  const user = await User.findOne({ email: DEMO_EMAIL });
  if (!user || user.status === "disabled") throw httpError(503, "Demo account is not available", "DEMO_UNAVAILABLE");
  return { token: signToken(user), user };
}
