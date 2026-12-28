import { createHash, randomBytes } from "node:crypto";
import type { z } from "zod";
import { UNKNOWN_USER_HASH, hashPassword, isPassword } from "../../core/auth/passwords.ts";
import { hashCode, newRecoveryCode, plainCode } from "../../core/auth/recoveryCode.ts";
import { signToken } from "../../core/auth/tokens.ts";
import { change } from "../../core/db/change.ts";
import { fail } from "../../core/errors.ts";
import { notify } from "../notifications/notify.ts";
import User from "../users/User.ts";
import { checkPassword, updateUser } from "../users/userService.ts";
import type { codeAndPassword, linkAndPassword } from "./authSchema.ts";
import ResetLink from "./ResetLink.ts";

// The ways back into an account without its password. No email is sent: somebody has the code that the app showed once, or gets a
// link from an admin.

// A new password, and a new code for the next time. Every device is signed out, the one that asks gets a new token.
// was: the hash of the code that was just used. Of two requests with the same code only one still finds it.
async function startAgain(userId: string, newPassword: string, was?: string) {
  const recoveryCode = newRecoveryCode();
  const [passwordHash, recoveryHash] = await Promise.all([hashPassword(newPassword), hashCode(recoveryCode)]);
  const user = await User.findOneAndUpdate(
    { _id: userId, ...(was && { recoveryHash: was }) },
    { $set: { passwordHash, recoveryHash }, $inc: { tokenVersion: 1 } },
    { returnDocument: "after" }
  );
  return user && { token: signToken(user), user, recoveryCode };
}

const wrongCode = () => fail("RECOVERY_FAILED", "The email or the recovery code is wrong");

export async function resetWithCode({ email, code, newPassword }: z.output<typeof codeAndPassword>) {
  const user = await User.findOne({ email }).select("recoveryHash status").lean();
  const hash = user?.recoveryHash;
  // Same message and the same work for an unknown email, an account without a code and a wrong code, like login()
  const matches = await isPassword(plainCode(code), hash ?? UNKNOWN_USER_HASH);
  if (!user || !hash || !matches) throw wrongCode();
  if (user.status === "disabled") throw fail("ACCOUNT_DISABLED", "Account disabled");

  const session = await change(String(user._id), () => startAgain(String(user._id), newPassword, hash));
  if (!session) throw wrongCode();
  return session;
}

// "Make a new code" in Settings: the one before stops working
export async function renewCode(userId: string, { password }: { password: string }) {
  await checkPassword(userId, password);
  const recoveryCode = newRecoveryCode();
  await updateUser(userId, { $set: { recoveryHash: await hashCode(recoveryCode) } });
  return { recoveryCode };
}

const LINK_MINUTES = 30;
const hashOf = (token: string) => createHash("sha256").update(token).digest("hex");

// The app puts the token behind the # of its address, which a browser never sends to a server
export async function makeResetLink(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + LINK_MINUTES * 60 * 1000);
  await ResetLink.findOneAndUpdate({ userId }, { $set: { tokenHash: hashOf(token), expiresAt } }, { upsert: true });
  return { token, expiresAt };
}

const oldLink = () => fail("RESET_LINK_INVALID", "This link has expired or was already used");

export async function resetWithLink({ token, newPassword }: z.output<typeof linkAndPassword>) {
  const link = await ResetLink.findOne({ tokenHash: hashOf(token), expiresAt: { $gt: new Date() } }).lean();
  if (!link) throw oldLink();
  const userId = String(link.userId);

  return change(userId, async () => {
    // Taken away in the same change, so it works once
    const { deletedCount } = await ResetLink.deleteOne({ _id: link._id });
    const session = deletedCount === 1 ? await startAgain(userId, newPassword) : null;
    if (!session) throw oldLink();
    if (session.user.status === "disabled") throw fail("ACCOUNT_DISABLED", "Account disabled");
    await notify(userId, {
      type: "password_reset",
      title: "Your password was changed with a link",
      message: "An admin made a link for a new password, and it was used. Was it not you? Write to the admin and choose another password.",
      link: "/settings/account",
      dedupeKey: `password-reset:${String(link._id)}:${link.expiresAt.getTime()}`,
    });
    return session;
  });
}
