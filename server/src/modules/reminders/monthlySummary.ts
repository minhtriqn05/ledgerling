import { VND } from "../../core/money/currency.ts";
import { shiftMonth } from "../../core/time/month.ts";
import { openBooks } from "../ledger/books.ts";
import { money, notify } from "../notifications/notify.ts";
import User from "../users/User.ts";

// On the morning of the 1st, for those who asked for it: what the month before has cost, and whether that was more or less than
// the one before that.
export async function sumUpTheMonth(today: string) {
  if (!today.endsWith("-01")) return;
  const month = shiftMonth(today.slice(0, 7), -1);
  for await (const { _id } of User.find({ "preferences.notifications.monthly": true, status: { $ne: "disabled" } }).select("_id").lean().cursor()) {
    const userId = String(_id);
    const [before, now] = await openBooks(userId).totals(month, VND, 2);
    const { expense: spent, income } = now!;
    if (spent === 0 && income === 0) continue;
    const difference = Math.abs(spent - before!.expense);
    const which = difference === 0 ? "same" : spent < before!.expense ? "less" : "more";
    await notify(userId, {
      type: "monthly_summary",
      title: `You spent ${money(spent)} in ${month}`,
      message: which === "same" ? "As much as the month before." : `${money(difference)} ${which} than the month before.`,
      link: `/reports?month=${month}`,
      params: { which, month, spent, difference },
      dedupeKey: `monthly:${month}`,
    });
  }
}
