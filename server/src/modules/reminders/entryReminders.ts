import { addDays, dayStart, nextDayStart } from "../../core/time/month.ts";
import { notify } from "../notifications/notify.ts";
import { USUAL_ENTRY_HOUR } from "../notifications/switches.ts";
import PushDevice from "../push/PushDevice.ts";
import Transaction from "../transactions/Transaction.ts";
import User from "../users/User.ts";

// In the evening, for somebody who has not written anything down today. Only for those with a device that shows it: in the list of
// the app it would be read by somebody who is writing already.
// Whoever has not opened the app for three evenings in a row is left in peace.
const EVENINGS = 3;

const hasWritten = async (userId: string, today: string) => {
  const day = { $gte: dayStart(today), $lt: nextDayStart(today) };
  const own = { userId, recurringRuleId: { $exists: false } };
  return Boolean((await Transaction.exists({ ...own, date: day })) ?? (await Transaction.exists({ ...own, createdAt: day })));
};

export async function remindToWrite(today: string, hour: number) {
  const people = await User.find({
    _id: { $in: await PushDevice.distinct("userId") },
    status: { $ne: "disabled" },
    seenOn: { $gte: addDays(today, -EVENINGS) },
    "preferences.notifications.entryHour": hour === USUAL_ENTRY_HOUR ? { $in: [hour, null] } : hour,
  })
    .select("_id")
    .lean();
  for (const { _id } of people) {
    const userId = String(_id);
    if (await hasWritten(userId, today)) continue;
    await notify(userId, {
      type: "entry_reminder",
      title: "Nothing written down today",
      message: "One line before it is forgotten, it takes a few seconds.",
      link: "/?quickAdd=1",
      dedupeKey: `entry:${today}`,
    });
  }
}
