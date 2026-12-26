import type { Model } from "mongoose";
import { together } from "../../core/db/change.ts";
import { findPage, type Paging } from "../../core/db/paging.ts";
import { fail } from "../../core/errors.ts";
import { escapeRegex } from "../../core/regex.ts";
import { VIETNAM_TIMEZONE, addDays, dayStart, nextDayStart, todayInVietnam } from "../../core/time/month.ts";
import Transaction from "../transactions/Transaction.ts";
import User from "../users/User.ts";
import type { Status } from "./adminSchema.ts";

const STATS_DAYS = 30;
const ACTIVE_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

// How many documents of a model were created on each of the given days (Vietnam time)
async function countPerDay(model: Model<never>, days: readonly string[]) {
  const rows = await model.aggregate<{ _id: string; count: number }>([
    { $match: { createdAt: { $gte: dayStart(days[0]!), $lt: nextDayStart(days.at(-1)!) } } },
    { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: VIETNAM_TIMEZONE } }, count: { $sum: 1 } } },
  ]);
  const counts = new Map(rows.map(({ _id, count }) => [_id, count]));
  return days.map((date) => ({ date, count: counts.get(date) ?? 0 }));
}

// Numbers for the Admin page. Only totals: no user data and no transaction details.
export async function getStats() {
  const today = todayInVietnam();
  const days = Array.from({ length: STATS_DAYS }, (_, i) => addDays(today, i - (STATS_DAYS - 1)));
  const activeSince = new Date(Date.now() - ACTIVE_DAYS * DAY_MS);

  const [totalUsers, totalTransactions, active, newUsersPerDay, transactionsPerDay] = await together(
    // The number of all documents is known without counting them
    () => User.estimatedDocumentCount(),
    () => Transaction.estimatedDocumentCount(),
    // "Active" = added at least one transaction in the last 7 days
    () => Transaction.distinct("userId", { createdAt: { $gte: activeSince } }),
    () => countPerDay(User as unknown as Model<never>, days),
    () => countPerDay(Transaction as unknown as Model<never>, days)
  );
  return { totalUsers, activeUsers7d: active.length, totalTransactions, newUsersPerDay, transactionsPerDay };
}

// Only these fields are ever read from the database (never passwordHash), and the answer is built field by field
const USER_FIELDS = "name email avatar role status createdAt";
interface Shown {
  _id: unknown;
  name: string;
  email: string;
  avatar?: { type: string; value: string } | null;
  role?: string;
  status?: string;
  createdAt: Date;
}

const toAdminUser = ({ _id, name, email, avatar, role = "user", status = "active", createdAt }: Shown, transactionCount: number) => ({
  _id,
  name,
  email,
  ...(avatar && { avatar }),
  role,
  status,
  createdAt,
  transactionCount,
});

// The user's own number of transactions, as a number only
async function countsFor(userIds: readonly unknown[]) {
  const rows = await Transaction.aggregate<{ _id: unknown; count: number }>([
    { $match: { userId: { $in: userIds } } },
    { $group: { _id: "$userId", count: { $sum: 1 } } },
  ]);
  return new Map(rows.map(({ _id, count }) => [String(_id), count]));
}

// Newest accounts first. q finds a part of the name or the email (case-insensitive).
export async function listUsers({ q, ...paging }: Paging & { q?: string }) {
  const search = q && new RegExp(escapeRegex(q), "i");
  const filter = search ? { $or: [{ name: search }, { email: search }] } : {};
  const { items, meta } = await findPage(User.find(filter).select(USER_FIELDS).sort({ createdAt: -1, _id: -1 }).lean<Shown[]>(), paging);
  const counts = await countsFor(items.map(({ _id }) => _id));
  return { items: items.map((user) => toAdminUser(user, counts.get(String(user._id)) ?? 0)), meta };
}

// Disables or enables an account. An admin cannot disable himself or another admin.
// Disabling raises tokenVersion, so the tokens the user already has stop working at once.
export async function setUserStatus(adminId: string, userId: string, status: Status) {
  const user = await User.findById(userId).select(USER_FIELDS).lean<Shown>();
  if (!user) throw fail("USER_NOT_FOUND", "User not found");
  if (status === "disabled" && userId === adminId) throw fail("CANNOT_DISABLE_SELF", "You cannot disable your own account");
  if (status === "disabled" && user.role === "admin") throw fail("CANNOT_DISABLE_ADMIN", "You cannot disable another admin");

  // Only a change raises the version, so pressing Disable twice does not log anybody out twice
  if (user.status !== status) {
    await User.updateOne({ _id: userId }, { $set: { status }, ...(status === "disabled" && { $inc: { tokenVersion: 1 } }) });
  }
  return toAdminUser({ ...user, status }, await Transaction.countDocuments({ userId }));
}
