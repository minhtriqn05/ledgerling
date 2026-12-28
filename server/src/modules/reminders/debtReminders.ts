import { addDays, dayNoon, vietnamDay } from "../../core/time/month.ts";
import { amountsOf } from "../debts/debtAmounts.ts";
import Debt from "../debts/Debt.ts";
import { money, notify } from "../notifications/notify.ts";

// Three days before a debt is due, and on the day itself. One that is paid back already says nothing.
const DAYS_BEFORE = [3, 0];

const TEXTS = {
  borrowSoon: (person: string) => `Three days left to pay back ${person}`,
  borrowToday: (person: string) => `Today you pay back ${person}`,
  lendSoon: (person: string) => `${person} pays you back in three days`,
  lendToday: (person: string) => `${person} pays you back today`,
};

export async function remindOfDebts(today: string) {
  const dueDate = { $in: DAYS_BEFORE.map((days) => dayNoon(addDays(today, days))) };
  for await (const debt of Debt.find({ dueDate }).select("userId kind person dueDate").lean().cursor()) {
    const userId = String(debt.userId);
    const { remaining: amount } = await amountsOf(userId, debt._id);
    if (amount <= 0) continue;
    const due = vietnamDay(debt.dueDate!);
    const which = `${debt.kind === "borrow" ? "borrow" : "lend"}${due === today ? "Today" : "Soon"}` as const;
    await notify(userId, {
      type: "debt_due",
      title: TEXTS[which](debt.person),
      message: `${money(amount)} left.`,
      link: "/debts",
      params: { which, person: debt.person, amount, due },
      // Another due date is another reminder
      dedupeKey: `debt:${String(debt._id)}:${due}:${due === today ? 0 : 3}`,
    });
  }
}
