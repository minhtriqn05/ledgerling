import { addDays, dayStart, nextDayStart } from "../../core/time/month.ts";
import Category from "../categories/Category.ts";
import { money, notify } from "../notifications/notify.ts";
import { processDueRules } from "../recurring/dueRules.ts";
import RecurringRule, { type RuleDocument } from "../recurring/RecurringRule.ts";
import { ensureDefaultWallet } from "../wallets/defaultWallet.ts";
import { getWallet } from "../wallets/walletService.ts";

// The recurring entries: written down in the morning of their day also for somebody who does not open the app, and said the evening
// before, while there is still time to put money into the wallet.

export async function runAllDueRules(today: string) {
  const owners = await RecurringRule.distinct("userId", { active: true, nextRunDate: { $lt: nextDayStart(today) } });
  for (const userId of owners) await processDueRules(String(userId));
}

type Rule = Pick<RuleDocument, "_id" | "userId" | "categoryId" | "walletId" | "amount" | "note" | "nextRunDate" | "endDate">;

async function remindOf(rule: Rule, day: string) {
  const userId = String(rule.userId);
  const category = await Category.findOne({ _id: rule.categoryId, userId }).select("name type").lean();
  if (!category) return;
  const walletId = rule.walletId ?? (await ensureDefaultWallet(userId))._id;
  const wallet = await getWallet(userId, String(walletId));
  const spends = category.type === "expense";
  const which = !spends ? "income" : wallet.available >= rule.amount ? "enough" : "short";
  const name = rule.note || category.name;
  const { amount } = rule;
  await notify(userId, {
    type: "recurring_due",
    title: `Due tomorrow: ${name}`.slice(0, 100),
    message: `${money(amount)}, ${wallet.name}.`,
    link: "/recurring",
    params: { which, name, amount, wallet: wallet.name, available: wallet.available },
    dedupeKey: `due:${String(rule._id)}:${day}`,
  });
}

export async function remindOfRules(today: string) {
  // A rule nobody has looked at for weeks still stands on its old date
  await runAllDueRules(today);
  const tomorrow = addDays(today, 1);
  const rules = RecurringRule.find({ active: true, nextRunDate: { $gte: dayStart(tomorrow), $lt: nextDayStart(tomorrow) } }).lean<Rule[]>();
  for (const rule of await rules) {
    if (!rule.endDate || rule.nextRunDate <= rule.endDate) await remindOf(rule, tomorrow);
  }
}
