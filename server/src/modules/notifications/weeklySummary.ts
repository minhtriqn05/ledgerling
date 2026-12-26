import mongoose from "mongoose";
import { VND } from "../../core/money/currency.ts";
import { addDays, dayStart, isoWeekKey, nextDayStart, todayInVietnam } from "../../core/time/month.ts";
import Category from "../categories/Category.ts";
import Transaction from "../transactions/Transaction.ts";
import Notification from "./Notification.ts";
import { money, notify } from "./notify.ts";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// What the user spent in the last 7 days (today included), VND only. Money set aside for savings goals was not spent, so the
// savings lines are left out.
async function loadWeekSpending(userId: string, today: string) {
  const rows = await Transaction.aggregate<{ _id: unknown; total: number; count: number }>([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        type: "expense",
        goalId: { $exists: false },
        currency: VND,
        date: { $gte: dayStart(addDays(today, -6)), $lt: nextDayStart(today) },
      },
    },
    { $group: { _id: "$categoryId", total: { $sum: "$amount" }, count: { $sum: 1 } } },
    { $sort: { total: -1, _id: 1 } },
  ]);

  const total = rows.reduce((sum, row) => sum + row.total, 0);
  const count = rows.reduce((sum, row) => sum + row.count, 0);
  const top = rows[0] ? await Category.findOne({ _id: rows[0]._id, userId }).select("name").lean() : null;
  return { total, count, topCategory: top?.name ?? null };
}

// Once a week, when the notifications are listed: a summary of the last 7 days. It needs at least one transaction other than
// a savings line (a brand new account, or one that only set money aside, has nothing to summarise). There is no cron job (the
// free Render server sleeps), so listing the notifications is the moment the week is checked.
export async function ensureWeeklySummary(userId: string): Promise<void> {
  const since = new Date(Date.now() - WEEK_MS);
  if (await Notification.exists({ userId, type: "weekly_summary", createdAt: { $gte: since } })) return;
  if (!(await Transaction.exists({ userId, goalId: { $exists: false } }))) return;

  const today = todayInVietnam();
  const { total, count, topCategory } = await loadWeekSpending(userId, today);
  await notify(userId, {
    type: "weekly_summary",
    title: "Your week in numbers",
    message:
      count === 0
        ? "You did not spend anything in the last 7 days."
        : `You spent ${money(total)} in ${count} transaction${count === 1 ? "" : "s"} in the last 7 days. Top category: ${topCategory}.`,
    link: "/reports",
    params: { total, count, topCategory, from: addDays(today, -6), to: today },
    dedupeKey: `weekly:${isoWeekKey(today)}`,
  });
}
