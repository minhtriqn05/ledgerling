import { change } from "../../core/db/change.ts";
import { say, when } from "../../core/events/events.ts";
import { findBudgetProgress } from "../budgets/budgetService.ts";
import Goal from "../savings/Goal.ts";
import User from "../users/User.ts";
import Notification, { SWITCH_OF_TYPE, type NotificationDocument, type NotificationType } from "./Notification.ts";

// The notifications that the app writes by itself. The other parts only say what happened (core/events/events.ts): a
// notification is a side effect, and the transaction or the deposit that caused it is saved whatever becomes of it.

interface Text {
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  params?: Record<string, unknown>;
  dedupeKey: string;
}

// 12345678 -> "12,345,678 VND" (the stored English text; the client formats numbers in the user's language)
export const money = (amount: number) => `${Math.round(amount).toLocaleString("en-US")} VND`;

// Creates a notification, unless the user turned this type off or the same event (dedupeKey) already notified: null then.
export async function notify(userId: string, text: Text): Promise<NotificationDocument | null> {
  const user = await User.findById(userId).select("preferences").lean();
  // A missing switch (account made before preferences existed) counts as on, only an explicit false turns it off
  if (!user || user.preferences?.notifications?.[SWITCH_OF_TYPE[text.type]] === false) return null;

  return change(userId, async () => {
    if (await Notification.exists({ userId, dedupeKey: text.dedupeKey })) return null;
    const notification = await Notification.create({ ...text, userId });
    say("notified", { id: notification.id, type: text.type });
    say("changed", { resources: ["notifications"] });
    return notification;
  });
}

// Warns once when the budget of an expense (same category, same month) reaches 80% and once when it goes past 100%
when("spent", async (userId, { categoryId, month }) => {
  const budget = await findBudgetProgress(userId, categoryId, month);
  if (!budget || budget.status === "ok") return;

  const isOver = budget.status === "over";
  const { name } = budget.category;
  await notify(userId, {
    type: isOver ? "budget_over" : "budget_warning",
    title: isOver ? `Over budget: ${name}` : `Budget warning: ${name}`,
    message: `${name} has used ${budget.percent}% of its ${month} budget (${money(budget.spent)} of ${money(budget.amount)}).`,
    link: `/budgets?month=${month}`,
    params: { categoryName: name, month, percent: budget.percent, spent: budget.spent, amount: budget.amount },
    dedupeKey: `budget:${budget._id}:${month}:${isOver ? 100 : 80}`,
  });
});

// The deposit that made the saved amount reach the target. More deposits afterwards (or a withdrawal) say nothing.
when("reached", async (userId, { goalId, contributionId }) => {
  const goal = await Goal.findOne({ _id: goalId, userId }).select("name targetAmount").lean();
  if (!goal) return;
  const { name, targetAmount } = goal;
  await notify(userId, {
    type: "goal_completed",
    title: `Goal reached: ${name}`,
    message: `You saved ${money(targetAmount)} for "${name}". Well done!`,
    link: "/savings",
    params: { goalName: name, targetAmount },
    dedupeKey: `goal:${goalId}:completed:${contributionId}`,
  });
});

when("repeated", async (userId, { transactionIds }) => {
  const count = transactionIds.length;
  await notify(userId, {
    type: "recurring_created",
    title: "Recurring transactions added",
    message: count === 1 ? "1 recurring transaction was added." : `${count} recurring transactions were added.`,
    link: "/transactions",
    params: { count },
    dedupeKey: `recurring:${transactionIds[0]}`,
  });
});
