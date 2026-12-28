import mongoose from "mongoose";
import { hashPassword } from "../../core/auth/passwords.ts";
import { change } from "../../core/db/change.ts";
import { EVERYTHING, say } from "../../core/events/events.ts";
import { VND } from "../../core/money/currency.ts";
import { addDays, dayNoon, monthRange, monthsFrom, shiftMonth, todayInVietnam } from "../../core/time/month.ts";
import Budget from "../budgets/Budget.ts";
import Category from "../categories/Category.ts";
import { DEFAULT_CATEGORIES, defaultCategoryDoc } from "../categories/defaultCategories.ts";
import { PAYMENT_KIND_OF, type DebtKind } from "../debts/debtKinds.ts";
import Debt from "../debts/Debt.ts";
import { openBooks } from "../ledger/books.ts";
import { rebuildLedger } from "../ledger/ledger.ts";
import { addTransactions, addTransfer } from "../ledger/store.ts";
import { SWITCHES, USUAL_ENTRY_HOUR } from "../notifications/switches.ts";
import { ensureWeeklySummary } from "../notifications/weeklySummary.ts";
import { runDueRules } from "../recurring/dueRules.ts";
import RecurringRule from "../recurring/RecurringRule.ts";
import Goal from "../savings/Goal.ts";
import { savingNote } from "../savings/savingNotes.ts";
import Transaction from "../transactions/Transaction.ts";
import TransactionTemplate from "../transactions/TransactionTemplate.ts";
import { OWNED_MODELS, deleteOwned } from "../users/ownedModels.ts";
import { DATA_VERSION } from "../users/upgradeService.ts";
import User from "../users/User.ts";
import { ensureDefaultWallet } from "../wallets/defaultWallet.ts";
import Wallet from "../wallets/Wallet.ts";
import { DEMO_AVATAR, DEMO_EMAIL, DEMO_NAME } from "./demoAccount.ts";
import {
  BUDGET_PLANS, DEBTS, GOALS, MONTHLY_TRANSFERS, MONTH_COUNT, OWN_CATEGORIES, RULES, TEMPLATES, WALLETS, type At, type WalletKey,
} from "./plan.ts";
import { dayOf, firstSaturdayFrom, plannedTransactions } from "./plannedTransactions.ts";

// Fills the demo account (demo@example.com) with the believable data of plan.ts, for the landing page's "Try the demo".
// Only the demo user's own documents are deleted and made again, and it is one change: a visitor who is signed in sees the
// old account or the new one, never half of it.
// Dates are counted back from today (Vietnam time): the last 4 months, the current one up to today and never later.

const LANGUAGE = "vi";
const { ObjectId } = mongoose.Types;

// Every delete is filtered by the demo user's id, which was found by its fixed email, so no other account is ever touched.
// The same user document is kept, so a visitor who is signed in does not lose the session.
async function resetUser(userId: string, passwordHash: string) {
  const fields = {
    email: DEMO_EMAIL,
    name: DEMO_NAME,
    passwordHash,
    avatar: DEMO_AVATAR,
    role: "user",
    status: "active",
    dataVersion: DATA_VERSION,
    "preferences.theme": "system",
    "preferences.daylight": "hour",
    "preferences.weekStartsOn": "monday",
    "preferences.notifications": { ...SWITCHES, entryHour: USUAL_ENTRY_HOUR },
  };
  // The language stays the visitor's own choice
  await User.updateOne({ _id: userId }, { $set: fields, $unset: { "preferences.language": "" } }, { upsert: true, runValidators: true });
  await deleteOwned(userId);
}

// The defaults in Vietnamese and the demo user's own categories, by the short key of the plan
async function createCategories(userId: string) {
  const definitions = [
    ...DEFAULT_CATEGORIES.map((definition) => ({ key: definition.key, doc: defaultCategoryDoc(definition, userId, LANGUAGE) })),
    ...OWN_CATEGORIES.map(({ key, ...fields }) => ({ key, doc: { ...fields, userId } })),
  ];
  const categories = await Category.insertMany(definitions.map(({ doc }) => doc));
  return new Map(definitions.map(({ key }, i) => [key, categories[i]!]));
}

async function createWallets(userId: string) {
  const cash = await ensureDefaultWallet(userId, LANGUAGE);
  cash.initialBalance = WALLETS.cash.initialBalance;
  await cash.save();
  const [bank, momo] = await Wallet.insertMany([{ userId, ...WALLETS.bank }, { userId, ...WALLETS.momo }]);
  return { cash, bank: bank!, momo: momo! };
}

// What every step below needs. The plan speaks in short keys ("food", "bank") and in [month, day], where month 0 is the
// oldest one; here they become the category, the wallet and the day.
async function createBasis(userId: string) {
  const today = todayInVietnam();
  const thisMonth = today.slice(0, 7);
  const months = monthsFrom(shiftMonth(thisMonth, 1 - MONTH_COUNT), MONTH_COUNT);
  const categories = await createCategories(userId);
  const wallets = await createWallets(userId);
  const categoryOf = (key: string) => {
    const category = categories.get(key);
    if (!category) throw new Error(`The demo has no category "${key}"`);
    return category;
  };
  return { userId, today, thisMonth, months, wallets, categoryOf, dayAt: ([month, day]: At) => dayOf(months[month]!, day) };
}
type Demo = Awaited<ReturnType<typeof createBasis>>;

interface Line {
  _id?: mongoose.Types.ObjectId;
  category: string;
  wallet: WalletKey;
  day: string;
  amount: number;
  note: string;
  tags?: string[];
  debtKind?: DebtKind;
  debtId?: mongoose.Types.ObjectId;
  goalId?: mongoose.Types.ObjectId;
}

function add({ categoryOf, wallets, userId }: Demo, lines: Line[]) {
  return addTransactions(
    lines.map(({ category, wallet, day, ...fields }) => {
      const { _id: categoryId, type } = categoryOf(category);
      // A line of the hidden savings category is an expense, like all others that are no debt and no income
      return { ...fields, userId, categoryId, walletId: wallets[wallet]._id, type: type === "saving" ? "expense" : type, date: dayNoon(day) };
    })
  );
}

async function createTransfers({ userId, today, months, wallets }: Demo) {
  for (const month of months) {
    for (const { from, to, day: number, ...fields } of MONTHLY_TRANSFERS) {
      const day = dayOf(month, number);
      if (day > today) continue;
      await addTransfer({ ...fields, userId, fromWalletId: wallets[from]._id, toWalletId: wallets[to]._id, date: dayNoon(day) });
    }
  }
}

// The debts with their opening transaction, their payments and the interest paid on them (a separate expense)
async function createDebts(demo: Demo) {
  const { userId, today, dayAt } = demo;
  const lines: Line[] = [];
  for (const { kind, person, dueInDays, at, payments, ...opening } of DEBTS.filter((plan) => dayAt(plan.at) <= today)) {
    const { _id: debtId } = await Debt.create({ userId, kind, person, dueDate: dueInDays ? dayNoon(addDays(today, dueInDays)) : null });
    lines.push({ ...opening, category: kind, debtKind: kind, debtId, day: dayAt(at) });

    const paid = PAYMENT_KIND_OF[kind];
    for (const { at: paidAt, interest, ...payment } of payments.filter((item) => dayAt(item.at) <= today)) {
      const day = dayAt(paidAt);
      lines.push({ ...payment, category: paid, debtKind: paid, debtId, day });
      if (interest) lines.push({ category: "bank", wallet: payment.wallet, amount: interest, note: `Tiền lãi trả ${person}`, day });
    }
  }
  await add(demo, lines);
}

// The recurring rules make their transactions themselves, the way they do it for any user
async function createRules({ userId, categoryOf, wallets, months }: Demo) {
  const oldest = months[0]!;
  const firstRun = (day: number | "saturday") => dayNoon(day === "saturday" ? firstSaturdayFrom(`${oldest}-01`) : dayOf(oldest, day));
  await RecurringRule.insertMany(
    RULES.map(({ category, wallet, amount, note, frequency, firstDay }) => ({
      userId, categoryId: categoryOf(category)._id, walletId: wallet && wallets[wallet]._id, amount, note, frequency, startDate: firstRun(firstDay), nextRunDate: firstRun(firstDay),
    }))
  );
  await runDueRules(userId);
}

// The savings goals. Each contribution is set aside from a wallet and is also a savings line in the expenses (same _id).
async function createGoals(demo: Demo) {
  const { userId, today, dayAt, wallets } = demo;
  const lines: Line[] = [];
  const goals = GOALS.map(({ contributions: planned, deadlineInDays, ...goal }) => {
    const goalId = new ObjectId();
    const contributions = planned
      .filter(([at]) => dayAt(at) <= today)
      .map(([at, amount, wallet, note]) => {
        const _id = new ObjectId();
        const day = dayAt(at);
        lines.push({ _id, goalId, category: "saving", wallet, amount, day, note: savingNote({ amount, goalName: goal.name, language: LANGUAGE, note }) });
        return { _id, amount, note, date: dayNoon(day), walletId: wallets[wallet]._id };
      });
    const savedAmount = contributions.reduce((sum, { amount }) => sum + amount, 0);
    return { ...goal, _id: goalId, userId, contributions, savedAmount, deadline: deadlineInDays ? dayNoon(addDays(today, deadlineInDays)) : null };
  });
  await Goal.insertMany(goals);
  await add(demo, lines);
}

// A round budget amount that puts `spent` at about `target` percent: the biggest step (500,000 down to 1,000)
// that still keeps the percent between min and max
function budgetAmount(spent: number, { target, min, max }: { target: number; min: number; max: number }) {
  for (const step of [500000, 100000, 50000, 10000, 1000]) {
    const amount = Math.round((spent * 100) / target / step) * step;
    const percent = amount > 0 ? (spent * 100) / amount : Infinity;
    if (percent >= min && percent < max) return amount;
  }
  return Math.max(1000, Math.round((spent * 100) / target / 1000) * 1000);
}

// The budgets of this month, from what was spent so far (the transactions of the rules included). The warnings they cause
// are written by the app itself, so the text and the numbers are the real ones.
async function createBudgets({ userId, categoryOf, thisMonth }: Demo) {
  const spending = await openBooks(userId).spending(thisMonth, VND);
  const totals = new Map(spending.map(({ category, total }) => [category.id, total]));
  const budgets = BUDGET_PLANS.map((plan) => {
    const { _id: categoryId } = categoryOf(plan.category);
    const spent = totals.get(String(categoryId)) ?? 0;
    return { userId, categoryId, month: thisMonth, amount: spent > 0 ? budgetAmount(spent, plan) : 0 };
  }).filter(({ amount }) => amount > 0);
  await Budget.insertMany(budgets);
  for (const { categoryId } of budgets) say("spent", { categoryId: String(categoryId), month: thisMonth });
}

// What the script prints: how many documents of each kind there are now, and the transactions of every month
async function summaryOf({ userId, today, months }: Demo) {
  const counts: Record<string, number> = {};
  for (const [name, model] of Object.entries(OWNED_MODELS) as unknown as [string, mongoose.Model<unknown>][]) counts[name] = await model.countDocuments({ userId });
  const transactionsByMonth: Record<string, number> = {};
  for (const month of months) {
    const { from, to } = monthRange(month);
    transactionsByMonth[month] = await Transaction.countDocuments({ userId, date: { $gte: from, $lt: to } });
  }
  return { email: DEMO_EMAIL, today, transactionsByMonth, ...counts };
}

// Returns a short summary of what was made. `password` becomes the demo account's password (DEMO_PASSWORD in .env).
export async function seedDemo({ password }: { password?: string }) {
  if (!password || password.length < 6) throw new Error("The demo password must be at least 6 characters (DEMO_PASSWORD)");
  const known = await User.findOne({ email: DEMO_EMAIL }).select("_id").lean();
  return makeDemo(String(known?._id ?? new ObjectId()), await hashPassword(password));
}

// The numbers as they were at first, counted back from today: an admin presses a button for it
export async function refreshDemo() {
  const known = await User.findOne({ email: DEMO_EMAIL }).select("passwordHash").lean();
  if (known) await makeDemo(String(known._id), known.passwordHash);
}

async function makeDemo(userId: string, passwordHash: string) {
  const demo = await change(userId, async () => {
    await resetUser(userId, passwordHash);
    const basis = await createBasis(userId);
    await createTransfers(basis);
    await add(basis, plannedTransactions(basis.months, basis.today));
    await createDebts(basis);
    await createRules(basis);
    await createGoals(basis);
    await createBudgets(basis);
    await TransactionTemplate.insertMany(TEMPLATES.map(({ category, ...fields }) => ({ ...fields, userId, categoryId: basis.categoryOf(category)._id })));
    await rebuildLedger(userId);
    say("changed", { resources: [EVERYTHING] });
    return basis;
  });
  await ensureWeeklySummary(userId);
  return summaryOf(demo);
}
