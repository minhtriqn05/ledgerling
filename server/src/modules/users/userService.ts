import type { UpdateQuery } from "mongoose";
import type { z } from "zod";
import { hashPassword, isPassword } from "../../core/auth/passwords.ts";
import { invalidToken } from "../../core/auth/requireAuth.ts";
import { signToken } from "../../core/auth/tokens.ts";
import AccountState from "../../core/db/AccountState.ts";
import { together } from "../../core/db/change.ts";
import { fail } from "../../core/errors.ts";
import Budget from "../budgets/Budget.ts";
import Category from "../categories/Category.ts";
import Debt from "../debts/Debt.ts";
import RecurringRule from "../recurring/RecurringRule.ts";
import Goal from "../savings/Goal.ts";
import Transaction from "../transactions/Transaction.ts";
import TransactionTemplate from "../transactions/TransactionTemplate.ts";
import Transfer from "../wallets/Transfer.ts";
import Wallet from "../wallets/Wallet.ts";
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
const OF_THE_DEVICE = ["theme", "language"];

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

// A wrong current password is a 400, not a 401: the client logs the user out on every 401. Every other device is logged out;
// this one gets a new token.
export async function changePassword(userId: string, passwords: z.output<typeof newPassword>) {
  const user = await getCurrentUser(userId);
  if (!(await isPassword(passwords.currentPassword, user.passwordHash))) throw fail("WRONG_PASSWORD", "Current password is incorrect");

  user.passwordHash = await hashPassword(passwords.newPassword);
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();
  return { token: signToken(user), user };
}

// The transactions for the file below, a few hundred at a time: ten years of them as full documents do not fit into the memory of
// the free server.
async function allTransactions(userId: string) {
  const cursor = Transaction.find({ userId })
    .sort({ date: -1, _id: -1 })
    .populate([
      { path: "categoryId", select: "name type" },
      { path: "walletId", select: "name type" },
      { path: "debtId", select: "person kind" },
      { path: "goalId", select: "name" },
    ])
    .cursor({ batchSize: 500 });
  const rows: object[] = [];
  for await (const transaction of cursor) rows.push(transaction.toJSON());
  return rows;
}

// Everything the user owns, as one JSON document the user can keep. No password hash (User.toJSON removes it).
// categoryId is populated so the file is readable on its own; the toJSON of each model renames it to "category". _id decides
// between documents of the same moment, so two exports of the same data have the same order. A debt or a savings line names
// its debt or goal; their own documents are in `debts` and `goals`.
export async function exportData(userId: string) {
  const CATEGORY = { path: "categoryId", select: "name type" };
  const WALLET = "name type";
  const [profile, categories, transactions, budgets, recurringRules, goals, templates, wallets, transfers, debts] = await together(
    () => getCurrentUser(userId),
    () => Category.find({ userId }).sort({ type: 1, name: 1 }),
    () => allTransactions(userId),
    () => Budget.find({ userId }).sort({ month: -1, _id: 1 }).populate(CATEGORY),
    () => RecurringRule.find({ userId }).sort({ nextRunDate: 1, _id: 1 }).populate([CATEGORY, { path: "walletId", select: WALLET }]),
    () => Goal.find({ userId }).sort({ createdAt: 1, _id: 1 }),
    () => TransactionTemplate.find({ userId }).sort({ name: 1 }).populate(CATEGORY),
    () => Wallet.find({ userId }).sort({ createdAt: 1, _id: 1 }),
    () => Transfer.find({ userId }).sort({ date: -1, _id: -1 }).populate([{ path: "fromWalletId", select: WALLET }, { path: "toWalletId", select: WALLET }]),
    () => Debt.find({ userId }).sort({ createdAt: 1, _id: 1 })
  );
  return { exportedAt: new Date().toISOString(), profile, categories, transactions, budgets, recurringRules, goals, templates, wallets, transfers, debts };
}

// Deletes the user and every document that belongs to the user. The password must be sent again.
export async function deleteAccount(userId: string, { password }: { password: string }) {
  const user = await getCurrentUser(userId);
  if (!(await isPassword(password, user.passwordHash))) throw fail("WRONG_PASSWORD", "Password is incorrect");

  await deleteOwned(userId);
  await AccountState.deleteOne({ _id: userId });
  await User.deleteOne({ _id: userId });
  return { deleted: true };
}
