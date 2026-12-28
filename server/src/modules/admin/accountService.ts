import { fail, type ErrorCode } from "../../core/errors.ts";
import { makeResetLink } from "../auth/recoveryService.ts";
import { isDemoEmail } from "../demo/demoAccount.ts";
import Transaction from "../transactions/Transaction.ts";
import User from "../users/User.ts";
import { checkPassword, removeAccount } from "../users/userService.ts";
import { writeDown } from "./adminLogService.ts";
import type { Status } from "./adminSchema.ts";
import { USER_FIELDS, isOwner, toAdminUser, type Shown } from "./adminUsers.ts";

// What an admin does with the account of somebody else. Each of them runs in one change of that account, together with its line in
// the log (AdminLog.ts).

interface Refusals {
  self: ErrorCode;
  admin: ErrorCode;
}
const PROTECTED: Refusals = { self: "CANNOT_CHANGE_SELF", admin: "ADMIN_PROTECTED" };

const find = (id: string) => User.findById(id).select(USER_FIELDS).lean<Shown>();

// The account an admin may change: not the own one, not the demo, not an owner, and another admin only as an owner. An owner is an
// admin that no admin has made (scripts/make-admin.ts), so nobody can take the site away from its owner.
async function accountFor(adminId: string, userId: string, refusals = PROTECTED): Promise<Shown> {
  const [admin, user] = [await find(adminId), await find(userId)];
  if (!user) throw fail("USER_NOT_FOUND", "User not found");
  if (isDemoEmail(user.email)) throw fail("DEMO_READ_ONLY", "Not available in the demo account");
  if (userId === adminId) throw fail(refusals.self, "You cannot do this to your own account");
  if (user.role === "admin" && (isOwner(user) || !admin || !isOwner(admin))) throw fail(refusals.admin, "Only the owner can do this to an admin, and nobody to the owner");
  return user;
}

const answer = async (user: Shown) => toAdminUser(user, await Transaction.countDocuments({ userId: String(user._id) }));
const SIGN_OUT = { $inc: { tokenVersion: 1 } };

// Disabling raises tokenVersion, so the tokens the user already has stop working at once
export async function setUserStatus(adminId: string, userId: string, status: Status) {
  const user = await accountFor(adminId, userId, { self: "CANNOT_DISABLE_SELF", admin: "CANNOT_DISABLE_ADMIN" });
  // Only a change raises the version, so pressing Disable twice does not log anybody out twice
  if ((user.status ?? "active") !== status) {
    await User.updateOne({ _id: userId }, { $set: { status }, ...(status === "disabled" && SIGN_OUT) });
    await writeDown(adminId, status === "disabled" ? "disabled" : "enabled", user.name);
  }
  return answer({ ...user, status });
}

export async function signOut(adminId: string, userId: string) {
  const user = await accountFor(adminId, userId);
  await User.updateOne({ _id: userId }, SIGN_OUT);
  await writeDown(adminId, "signedOut", user.name);
  return answer(user);
}

// The three below ask for the password of the admin again: an open computer is not enough for them

export async function makeLink(adminId: string, userId: string, password: string) {
  await checkPassword(adminId, password);
  const user = await accountFor(adminId, userId);
  await writeDown(adminId, "linkMade", user.name);
  return makeResetLink(userId);
}

export async function setUserRole(adminId: string, userId: string, { role, password }: { role: "user" | "admin"; password: string }) {
  await checkPassword(adminId, password);
  const admin = await find(adminId);
  if (!admin || !isOwner(admin)) throw fail("OWNER_ONLY", "Only the owner can give or take the role");
  const user = await accountFor(adminId, userId);
  if ((user.role ?? "user") !== role) {
    await User.updateOne({ _id: userId }, role === "admin" ? { $set: { role, adminBy: adminId } } : { $set: { role }, $unset: { adminBy: "" } });
    await writeDown(adminId, role === "admin" ? "madeAdmin" : "madeUser", user.name);
  }
  return answer({ ...user, role, ...(role === "admin" && { adminBy: adminId }) });
}

export async function deleteUser(adminId: string, userId: string, password: string) {
  await checkPassword(adminId, password);
  const user = await accountFor(adminId, userId);
  await removeAccount(userId);
  await writeDown(adminId, "deleted", user.name);
  return { deleted: true };
}
