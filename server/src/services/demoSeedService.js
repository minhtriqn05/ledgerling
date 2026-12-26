import mongoose from "mongoose";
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
import { DEMO_AVATAR, DEMO_EMAIL, DEMO_NAME } from "../utils/demo.js";
import { DEFAULT_CATEGORIES, defaultCategoryDoc } from "../utils/defaultCategories.js";
import { VND } from "../utils/currency.js";
import { OWNED_MODELS, deleteOwned } from "../utils/ownedModels.js";
import { hashPassword } from "../utils/passwords.js";
import { savingNote } from "../utils/savingNotes.js";
import { addDays, dayNoon, monthRange, shiftMonth, todayInVietnam } from "../utils/month.js";
import { BUDGET_PLANS, DEBTS, GOALS, MONTHLY_TRANSFERS, MONTH_COUNT, OWN_CATEGORIES, RULES, TEMPLATES, WALLETS } from "./demo/plan.js";
import { dayOf, firstSaturdayFrom, plannedTransactions } from "./demo/transactions.js";
import { notifyBudgetThresholds } from "./budgetAlertService.js";
import { ensureWeeklySummary } from "./notificationService.js";
import { processDueRules } from "./recurringService.js";
import { DATA_VERSION } from "./upgradeService.js";
import { ensureDefaultWallet } from "./walletService.js";

// Fills the demo account (demo@example.com) with the believable data of demo/plan.js, for the landing page's "Try the demo".
// Only the demo user's own documents are deleted and made again; nobody else's data is touched.
// Dates are counted back from today (Vietnam time): the last 4 months, the current one up to today and never later.

const LANGUAGE = "vi";

// Deletes everything the demo user owns, and returns the user (made if it did not exist yet).
// Every delete is filtered by the demo user's _id, found by its fixed email, so no other account is ever touched.
// The same user document is kept, so a visitor who is signed in does not lose the session.
async function resetUser(password) {
  const passwordHash = await hashPassword(password);
  const user = await User.findOneAndUpdate(
    { email: DEMO_EMAIL },
    {
      $set: {
        name: DEMO_NAME,
        passwordHash,
        avatar: DEMO_AVATAR,
        role: "user",
        status: "active",
        dataVersion: DATA_VERSION,
        "preferences.theme": "dark",
        "preferences.weekStartsOn": "monday",
        "preferences.notifications": { budget: true, goals: true, recurring: true, weekly: true },
      },
      // The language stays the visitor's own choice
      $unset: { "preferences.language": "" },
    },
    { upsert: true, returnDocument: "after", runValidators: true }
  );
  if (!user?._id) throw new Error("Could not find or create the demo user");
  await deleteOwned(user._id);
  return user;
}

// The defaults in Vietnamese and the demo user's own categories, as a Map by the short key of the plan
async function createCategories(userId) {
  const definitions = [
    ...DEFAULT_CATEGORIES.map((definition) => ({ key: definition.key, doc: defaultCategoryDoc(definition, userId, LANGUAGE) })),
    ...OWN_CATEGORIES.map(({ key, ...fields }) => ({ key, doc: { ...fields, userId, debtKind: null, system: false } })),
  ];
  const categories = await Category.insertMany(definitions.map(({ doc }) => doc));
  return new Map(definitions.map(({ key }, i) => [key, categories[i]]));
}

async function createWallets(userId) {
  const cash = await ensureDefaultWallet(userId, LANGUAGE);
  cash.initialBalance = WALLETS.cash.initialBalance;
  await cash.save();
  const [bank, momo] = await Wallet.insertMany([{ userId, ...WALLETS.bank }, { userId, ...WALLETS.momo }]);
  return { cash, bank, momo };
}

// What every step below needs. The plan speaks in short keys ("food", "bank") and in [month, day], where month 0 is the
// oldest one; here they become the category, the wallet and the day.
async function createBasis(userId) {
  const today = todayInVietnam();
  const thisMonth = today.slice(0, 7);
  const months = Array.from({ length: MONTH_COUNT }, (_, i) => shiftMonth(thisMonth, i - (MONTH_COUNT - 1)));
  const categories = await createCategories(userId);
  const wallets = await createWallets(userId);
  return {
    userId, today, thisMonth, months, wallets,
    category: (key) => categories.get(key),
    dayAt: ([month, day]) => dayOf(months[month], day),
  };
}

// The document of a transaction { category, wallet, day, amount, note ... }. It has the type of its category, unless the
// item names another one.
const transactionOf = ({ userId, category, wallets }, { category: key, wallet, day, ...fields }) => ({
  userId,
  categoryId: category(key)._id,
  type: category(key).type,
  walletId: wallets[wallet]._id,
  currency: VND,
  date: dayNoon(day),
  ...fields,
});

async function createTransfers({ userId, today, months, wallets }) {
  const transfers = months.flatMap((month) => MONTHLY_TRANSFERS.map((item) => ({ ...item, day: dayOf(month, item.day) })));
  await Transfer.insertMany(
    transfers
      .filter(({ day }) => day <= today)
      .map(({ from, to, day, ...fields }) => ({
        userId, fromWalletId: wallets[from]._id, toWalletId: wallets[to]._id, date: dayNoon(day), ...fields,
      }))
  );
}

// The debts with their opening transaction, their payments and the interest paid on them (a separate expense)
async function createDebts(demo) {
  const { userId, today, dayAt } = demo;
  const lines = [];
  for (const { kind, person, dueInDays, at, amount, wallet, note, payments } of DEBTS.filter((plan) => dayAt(plan.at) <= today)) {
    const debt = await Debt.create({ userId, kind, person, dueDate: dueInDays ? dayNoon(addDays(today, dueInDays)) : null });
    lines.push({ category: kind, debtKind: kind, debtId: debt._id, wallet, amount, note, day: dayAt(at) });

    const paymentKind = kind === "borrow" ? "repay" : "collect";
    for (const { at: paidAt, interest, ...payment } of payments.filter((item) => dayAt(item.at) <= today)) {
      const day = dayAt(paidAt);
      lines.push({ category: paymentKind, debtKind: paymentKind, debtId: debt._id, day, ...payment });
      if (interest) lines.push({ category: "bank", wallet: payment.wallet, amount: interest, note: `Tiền lãi trả ${person}`, day });
    }
  }
  await Transaction.insertMany(lines.map((line) => transactionOf(demo, line)));
}

// The recurring rules make their transactions themselves (processDueRules), the way the app does it for any user
async function createRules({ userId, category, wallets, months }) {
  const firstRun = (firstDay) => dayNoon(firstDay === "saturday" ? firstSaturdayFrom(`${months[0]}-01`) : dayOf(months[0], firstDay));
  const rules = await RecurringRule.insertMany(
    RULES.map(({ category: key, amount, note, frequency, firstDay }) => ({
      userId, categoryId: category(key)._id, amount, note, frequency, startDate: firstRun(firstDay), nextRunDate: firstRun(firstDay),
    }))
  );
  await processDueRules(userId);
  const viaBank = rules.filter((_, i) => RULES[i].wallet === "bank").map((rule) => rule._id);
  await Transaction.updateMany({ userId, recurringRuleId: { $in: viaBank } }, { walletId: wallets.bank._id });
}

// The savings goals. Each contribution is set aside from a wallet and is also a savings line in the expenses (same _id).
async function createGoals(demo) {
  const { userId, today, dayAt, wallets } = demo;
  const lines = [];
  const goals = GOALS.map(({ name, targetAmount, deadlineInDays, color, contributions: planned }) => {
    const goalId = new mongoose.Types.ObjectId();
    const contributions = planned
      .filter(([at]) => dayAt(at) <= today)
      .map(([at, amount, wallet, note]) => {
        const _id = new mongoose.Types.ObjectId();
        const lineNote = savingNote({ amount, goalName: name, language: LANGUAGE, note });
        lines.push({ _id, category: "saving", type: "expense", wallet, goalId, amount, note: lineNote, day: dayAt(at) });
        return { _id, amount, note, date: dayNoon(dayAt(at)), walletId: wallets[wallet]._id };
      });
    return {
      _id: goalId, userId, name, targetAmount, color, contributions,
      savedAmount: contributions.reduce((sum, item) => sum + item.amount, 0),
      deadline: deadlineInDays ? dayNoon(addDays(today, deadlineInDays)) : null,
    };
  });
  await Goal.insertMany(goals);
  await Transaction.insertMany(lines.map((line) => transactionOf(demo, line)));
}

// What each expense category spent in the current month so far (the rules' transactions included)
async function spentThisMonth(userId, month) {
  const { from, to } = monthRange(month);
  const rows = await Transaction.aggregate([
    { $match: { userId, type: "expense", currency: VND, date: { $gte: from, $lt: to } } },
    { $group: { _id: "$categoryId", total: { $sum: "$amount" } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.total]));
}

// A round budget amount that puts `spent` at about `target` percent: the biggest step (500,000 down to 1,000)
// that still keeps the percent between min and max
function budgetAmount(spent, { target, min, max }) {
  for (const step of [500000, 100000, 50000, 10000, 1000]) {
    const amount = Math.round((spent * 100) / target / step) * step;
    const percent = amount > 0 ? (spent * 100) / amount : Infinity;
    if (percent >= min && percent < max) return amount;
  }
  return Math.max(1000, Math.round((spent * 100) / target / 1000) * 1000);
}

// The budgets of this month, from what was spent so far, and the warnings they cause: made by the app's own function, so
// the text and the numbers are the real ones
async function createBudgets({ userId, category, today, thisMonth }) {
  const spent = await spentThisMonth(userId, thisMonth);
  const budgets = BUDGET_PLANS.map((plan) => {
    const categoryId = category(plan.category)._id;
    const amountSpent = spent.get(String(categoryId)) ?? 0;
    return { userId, categoryId, month: thisMonth, amount: amountSpent > 0 ? budgetAmount(amountSpent, plan) : 0 };
  }).filter(({ amount }) => amount > 0);
  await Budget.insertMany(budgets);
  for (const { categoryId } of budgets) {
    await notifyBudgetThresholds(userId, { type: "expense", currency: VND, date: dayNoon(today), categoryId });
  }
}

// What the script prints: how many documents of each kind there are now, and the transactions of every month
async function summaryOf({ userId, today, months }) {
  const summary = { email: DEMO_EMAIL, today, transactionsByMonth: {} };
  for (const [name, model] of Object.entries(OWNED_MODELS)) summary[name] = await model.countDocuments({ userId });
  for (const month of months) {
    const { from, to } = monthRange(month);
    summary.transactionsByMonth[month] = await Transaction.countDocuments({ userId, date: { $gte: from, $lt: to } });
  }
  return summary;
}

// Returns a short summary of what was made. `password` becomes the demo account's password (DEMO_PASSWORD in .env).
export async function seedDemo({ password }) {
  if (typeof password !== "string" || password.length < 6) {
    throw new Error("The demo password must be at least 6 characters (DEMO_PASSWORD)");
  }

  const { _id: userId } = await resetUser(password);
  const demo = await createBasis(userId);
  await createTransfers(demo);
  await Transaction.insertMany(plannedTransactions(demo.months, demo.today).map((item) => transactionOf(demo, item)));
  await createDebts(demo);
  await createRules(demo);
  await createGoals(demo);
  await createBudgets(demo);
  await TransactionTemplate.insertMany(TEMPLATES.map(({ category: key, ...fields }) => ({ userId, categoryId: demo.category(key)._id, ...fields })));
  await ensureWeeklySummary(userId);
  return summaryOf(demo);
}
