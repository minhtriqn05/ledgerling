import type { Model } from "mongoose";
import { together } from "../../core/db/change.ts";
import { findPage, type Paging } from "../../core/db/paging.ts";
import { escapeRegex } from "../../core/regex.ts";
import { VIETNAM_TIMEZONE, addDays, dayStart, nextDayStart, todayInVietnam } from "../../core/time/month.ts";
import Transaction from "../transactions/Transaction.ts";
import User from "../users/User.ts";
import { USER_FIELDS, toAdminUser, type Shown } from "./adminUsers.ts";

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

  const [totalUsers, seenToday, totalTransactions, active, newUsersPerDay, transactionsPerDay] = await together(
    // The number of all documents is known without counting them
    () => User.estimatedDocumentCount(),
    () => User.countDocuments({ seenOn: today }),
    () => Transaction.estimatedDocumentCount(),
    // "Active" = added at least one transaction in the last 7 days
    () => Transaction.distinct("userId", { createdAt: { $gte: activeSince } }),
    () => countPerDay(User as unknown as Model<never>, days),
    () => countPerDay(Transaction as unknown as Model<never>, days)
  );
  return { totalUsers, seenToday, activeUsers7d: active.length, totalTransactions, newUsersPerDay, transactionsPerDay };
}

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
