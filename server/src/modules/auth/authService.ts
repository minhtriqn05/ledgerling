import mongoose from "mongoose";
import type { z } from "zod";
import { accounts } from "../../core/auth/accounts.ts";
import { UNKNOWN_USER_HASH, hashPassword, isPassword } from "../../core/auth/passwords.ts";
import { hashCode, newRecoveryCode } from "../../core/auth/recoveryCode.ts";
import { signToken } from "../../core/auth/tokens.ts";
import { change } from "../../core/db/change.ts";
import { fail } from "../../core/errors.ts";
import { DEFAULT_LANGUAGE } from "../../core/languages.ts";
import { letIn } from "../admin/siteService.ts";
import { createDefaultCategories } from "../categories/categoryService.ts";
import { DEMO_EMAIL } from "../demo/demoAccount.ts";
import { openBooks } from "../ledger/books.ts";
import { countUnread } from "../notifications/notificationService.ts";
import { processDueRules } from "../recurring/dueRules.ts";
import { randomPresetAvatar } from "../users/avatars.ts";
import { DATA_VERSION } from "../users/upgradeService.ts";
import User, { type UserDocument } from "../users/User.ts";
import { updateUser } from "../users/userService.ts";
import { ensureDefaultWallet } from "../wallets/defaultWallet.ts";
import type { NewAccount, credentials } from "./authSchema.ts";

const sessionOf = (user: UserDocument) => ({ token: signToken(user), user });

// `language`: the language of the app the person signs up in, which names the default categories and the Cash wallet
export async function register({ name, email, password, language = DEFAULT_LANGUAGE }: NewAccount) {
  // Friendly message first; the unique index on email is the safety net if two requests race
  if (await User.exists({ email })) throw fail("EMAIL_TAKEN", "Email is already registered");
  await letIn();

  const recoveryCode = newRecoveryCode();
  const [passwordHash, recoveryHash] = await Promise.all([hashPassword(password), hashCode(recoveryCode)]);
  const _id = new mongoose.Types.ObjectId();
  const userId = String(_id);
  return change(userId, async () => {
    // A new account is up to date: it never needs the upgrade of older accounts (users/upgradeService.ts)
    const user = await User.create({ _id, name, email, passwordHash, recoveryHash, avatar: randomPresetAvatar(), dataVersion: DATA_VERSION });
    // Every new account starts with a ready-made set of categories and one wallet
    await createDefaultCategories(userId, language);
    await ensureDefaultWallet(userId, language);
    return { ...sessionOf(user), recoveryCode };
  });
}

export async function login({ email, password }: z.output<typeof credentials>) {
  const user = await User.findOne({ email });
  // Same message (and the same work) for an unknown email and a wrong password, so nobody can learn which emails exist
  const matches = await isPassword(password, user?.passwordHash ?? UNKNOWN_USER_HASH);
  if (!user || !matches) throw fail("INVALID_CREDENTIALS", "Invalid email or password");
  // Checked after the password, so only the owner of the account learns that it was disabled
  if (user.status === "disabled") throw fail("ACCOUNT_DISABLED", "Account disabled");

  // scripts/make-admin.ts changes a role in another process, where nothing empties the memory of this one
  accounts.forget(user.id);
  return sessionOf(user);
}

// "Try the demo": signs in as the demo user without a password. The account is made by `npm run seed`; until then (or after
// someone deleted it) there is nothing to sign in to.
export async function loginDemo() {
  const user = await User.findOne({ email: DEMO_EMAIL });
  if (!user || user.status === "disabled") throw fail("DEMO_UNAVAILABLE", "Demo account is not available");
  return sessionOf(user);
}

// Raises the token version: every token made before (on every device) stops working. The device that asked gets a new token,
// so it stays signed in.
export const logoutAll = async (userId: string) => sessionOf(await updateUser(userId, { $inc: { tokenVersion: 1 } }));

// The number on the bell comes with the answers that say who is signed in, because the app shows both at once. The recurring
// transactions that are due make a notification, so they come first.
export async function sessionNews(userId: string) {
  await processDueRules(userId);
  const { count } = await countUnread(userId);
  return { unreadNotifications: count };
}

// Right after signing in the app has nothing else yet
export async function signInNews(userId: string) {
  const news = await sessionNews(userId);
  return { ...news, hasTransactions: await openBooks(userId).hasTransactions() };
}
