import User from "../models/User.js";
import Category from "../models/Category.js";
import Transaction from "../models/Transaction.js";
import Budget from "../models/Budget.js";
import RecurringRule from "../models/RecurringRule.js";
import Goal from "../models/Goal.js";
import TransactionTemplate from "../models/TransactionTemplate.js";
import Wallet from "../models/Wallet.js";
import Transfer from "../models/Transfer.js";
import Debt from "../models/Debt.js";
import { httpError, invalidToken } from "../utils/httpError.js";
import { deleteOwned } from "../utils/ownedModels.js";
import { hashPassword, isPassword } from "../utils/passwords.js";
import { getCurrentUser, signToken } from "./authService.js";

// Changes the account and returns it as it is now. A valid token can outlive its account (e.g. the user was deleted).
async function updateUser(userId, update) {
  const user = await User.findByIdAndUpdate(userId, update, { returnDocument: "after", runValidators: true });
  if (!user) throw invalidToken();
  return user;
}

// The demo account belongs to all its visitors at once: what one of them chooses here stays on their own device
const OF_THE_DEVICE = ["theme", "language"];

// Changes only the preferences that are sent. $set on one path each (not on the whole object),
// so a preference that is not sent keeps its value.
export async function updatePreferences({ id, isDemo }, { notifications = {}, ...others }) {
  const changes = {};
  for (const [key, value] of Object.entries(notifications)) {
    changes[`preferences.notifications.${key}`] = value;
  }
  for (const [key, value] of Object.entries(others)) {
    if (!isDemo || !OF_THE_DEVICE.includes(key)) changes[`preferences.${key}`] = value;
  }
  return updateUser(id, { $set: changes });
}

export const updateProfile = (userId, { name }) => updateUser(userId, { $set: { name } });

// avatar is { type, value } already checked by validateAvatar
export const setAvatar = (userId, avatar) => updateUser(userId, { $set: { avatar } });

// No avatar = the app shows the first letter of the name again
export const removeAvatar = (userId) => updateUser(userId, { $unset: { avatar: "" } });

// A wrong current password is a 400, not a 401: the client logs the user out on every 401.
export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await getCurrentUser(userId);
  if (!(await isPassword(currentPassword, user.passwordHash))) {
    throw httpError(400, "Current password is incorrect", "WRONG_PASSWORD");
  }

  user.passwordHash = await hashPassword(newPassword);
  // Every other device is logged out; this one gets a new token below
  user.tokenVersion += 1;
  await user.save();

  return { token: signToken(user), user };
}

// Everything the user owns, as one JSON document the user can keep. No password hash (User.toJSON removes it).
export async function exportData(userId) {
  const user = await getCurrentUser(userId);

  // categoryId is populated so the file is readable on its own; the toJSON of each model renames it to "category".
  // _id decides between documents of the same moment, so two exports of the same data have the same order.
  // A debt or a savings line names its debt or goal; their own documents are in `debts` and `goals`
  const withCategory = (query) => query.populate("categoryId", "name type");
  const [categories, transactions, budgets, recurringRules, goals, templates, wallets, transfers, debts] = await Promise.all([
    Category.find({ userId }).sort({ type: 1, name: 1 }),
    withCategory(Transaction.find({ userId }).sort({ date: -1, _id: -1 }))
      .populate("walletId", "name type")
      .populate("debtId", "person kind")
      .populate("goalId", "name"),
    withCategory(Budget.find({ userId }).sort({ month: -1, _id: 1 })),
    withCategory(RecurringRule.find({ userId }).sort({ nextRunDate: 1, _id: 1 })),
    Goal.find({ userId }).sort({ createdAt: 1, _id: 1 }),
    withCategory(TransactionTemplate.find({ userId }).sort({ name: 1 })),
    Wallet.find({ userId }).sort({ createdAt: 1, _id: 1 }),
    Transfer.find({ userId }).sort({ date: -1, _id: -1 }).populate("fromWalletId", "name type").populate("toWalletId", "name type"),
    Debt.find({ userId }).sort({ createdAt: 1, _id: 1 }),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    profile: user,
    categories,
    transactions,
    budgets,
    recurringRules,
    goals,
    templates,
    wallets,
    transfers,
    debts,
  };
}

// Deletes the user and every document that belongs to the user. The password must be sent again.
export async function deleteAccount(userId, { password }) {
  const user = await getCurrentUser(userId);
  if (!(await isPassword(password, user.passwordHash))) throw httpError(400, "Password is incorrect", "WRONG_PASSWORD");

  await deleteOwned(userId);
  await User.deleteOne({ _id: userId });
}
