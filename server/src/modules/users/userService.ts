import type { UpdateQuery } from "mongoose";
import type { z } from "zod";
import { hashPassword, isPassword } from "../../core/auth/passwords.ts";
import { invalidToken } from "../../core/auth/requireAuth.ts";
import { signToken } from "../../core/auth/tokens.ts";
import AccountState from "../../core/db/AccountState.ts";
import { fail } from "../../core/errors.ts";
import { deleteOwned } from "./ownedModels.ts";
import User, { type UserDocument } from "./User.ts";
import type { newAvatar, newPassword, newPreferences } from "./userSchema.ts";

// A valid token can outlive its account (the user was deleted a moment ago)
export async function getCurrentUser(userId: string): Promise<UserDocument> {
  const user = await User.findById(userId);
  if (!user) throw invalidToken();
  return user;
}

// Changes the account and returns it as it is now
export async function updateUser(userId: string, update: UpdateQuery<UserDocument>): Promise<UserDocument> {
  const user = await User.findByIdAndUpdate(userId, update, { returnDocument: "after", runValidators: true });
  if (!user) throw invalidToken();
  return user;
}

// The demo account belongs to all its visitors at once: what one of them chooses here stays on their own device
const OF_THE_DEVICE = ["theme", "daylight", "language"];

// Changes only the preferences that are sent. $set on one path each (not on the whole object), so a preference that is not
// sent keeps its value.
export function updatePreferences({ id, isDemo }: { id: string; isDemo: boolean }, { notifications = {}, ...others }: z.output<typeof newPreferences>) {
  const chosen = Object.entries(others).filter(([key]) => !isDemo || !OF_THE_DEVICE.includes(key));
  const changes = [
    ...Object.entries(notifications).map(([key, value]) => [`preferences.notifications.${key}`, value]),
    ...chosen.map(([key, value]) => [`preferences.${key}`, value]),
  ];
  return updateUser(id, { $set: Object.fromEntries(changes) });
}

export const updateProfile = (userId: string, { name }: { name: string }) => updateUser(userId, { $set: { name } });

export const setAvatar = (userId: string, avatar: z.output<typeof newAvatar>) => updateUser(userId, { $set: { avatar } });

// No avatar = the app shows the first letter of the name again
export const removeAvatar = (userId: string) => updateUser(userId, { $unset: { avatar: "" } });

// For what an open computer alone must not be able to do. A wrong password is a 400, not a 401: the client logs the user out on
// every 401.
export async function checkPassword(userId: string, password: string, problem = "Password is incorrect"): Promise<UserDocument> {
  const user = await getCurrentUser(userId);
  if (!(await isPassword(password, user.passwordHash))) throw fail("WRONG_PASSWORD", problem);
  return user;
}

// Every other device is logged out; this one gets a new token.
export async function changePassword(userId: string, passwords: z.output<typeof newPassword>) {
  const user = await checkPassword(userId, passwords.currentPassword, "Current password is incorrect");
  user.passwordHash = await hashPassword(passwords.newPassword);
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();
  return { token: signToken(user), user };
}

// Deletes the user and every document that belongs to the user
export async function removeAccount(userId: string) {
  await deleteOwned(userId);
  await AccountState.deleteOne({ _id: userId });
  await User.deleteOne({ _id: userId });
}

// The password must be sent again
export async function deleteAccount(userId: string, { password }: { password: string }) {
  await checkPassword(userId, password);
  await removeAccount(userId);
  return { deleted: true };
}
