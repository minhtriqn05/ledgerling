import type { z } from "zod";
import { cardsOf } from "../../core/cards.ts";
import { together } from "../../core/db/change.ts";
import { checkVersion } from "../../core/db/version.ts";
import { fail } from "../../core/errors.ts";
import { dayNoon } from "../../core/time/month.ts";
import { openBooks } from "../ledger/books.ts";
import { removeTransactions } from "../ledger/store.ts";
import Transaction from "../transactions/Transaction.ts";
import type { WalletDoc } from "../wallets/Wallet.ts";
import { WALLET_FIELDS } from "../wallets/walletService.ts";
import Goal, { type ContributionDocument, type GoalDocument } from "./Goal.ts";
import type { newGoal, wholeGoal } from "./goalSchema.ts";
import { walletOf } from "./savingLines.ts";

// Savings goals ("Tiết kiệm" in the app). Money is set aside for a goal from one wallet: it stays in the wallet (its balance
// does not change) but is no longer available there (walletService.ts). How the money goes in and out is in
// contributionService.ts.

// Filtering by userId as well means another user's goal looks like it does not exist (404)
export async function findOwnedGoal(userId: string, id: string): Promise<GoalDocument> {
  const goal = await Goal.findOne({ _id: id, userId });
  if (!goal) throw fail("GOAL_NOT_FOUND", "Goal not found");
  return goal;
}

// The wallet of a contribution as the API shows it. An entry made before savings came from wallets has none: its money is in
// the default wallet.
function walletCards(wallets: WalletDoc[]) {
  const cardOf = cardsOf(wallets, WALLET_FIELDS);
  const defaultId = wallets.find(({ isDefault }) => isDefault)!._id;
  return (entry: ContributionDocument) => cardOf(walletOf(entry, defaultId));
}
type WalletCard = ReturnType<typeof walletCards>;

// The goal as the API returns it: the document, how far it is, and the wallets that hold its money
// ({ wallet, saved }, the most first; a wallet whose savings went back to 0 is left out).
// progress is a percent with 1 decimal, rounded down, so 100 always means the goal is reached (99.96% shows as 99.9).
// remaining never goes below 0, even when more than the target was saved. The history is only sent by withHistory.
function withProgress(goal: GoalDocument, walletCard: WalletCard) {
  const held = new Map<ReturnType<WalletCard>, number>();
  for (const entry of goal.contributions) held.set(walletCard(entry), (held.get(walletCard(entry)) ?? 0) + entry.amount);
  const { contributions: _history, ...json } = goal.toJSON();
  const { savedAmount, targetAmount } = goal;
  return {
    ...json,
    progress: Math.min(100, Math.floor((savedAmount / targetAmount) * 1000) / 10),
    remaining: Math.max(0, targetAmount - savedAmount),
    completed: savedAmount >= targetAmount,
    wallets: [...held]
      .map(([wallet, saved]) => ({ wallet, saved }))
      .filter(({ saved }) => saved !== 0)
      .sort((a, b) => b.saved - a.saved),
  };
}
type ShownGoal = ReturnType<typeof withProgress>;

// The goal with its history, newest first. Entries of the same day keep the order they were added in (last added first).
export async function withHistory(userId: string, goal: GoalDocument) {
  const walletCard = walletCards(await openBooks(userId).wallets());
  const contributions = goal.contributions
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => Number(b.entry.date) - Number(a.entry.date) || b.index - a.index)
    .map(({ entry }) => {
      const { walletId: _wallet, ...json } = entry.toJSON();
      return { ...json, wallet: walletCard(entry) };
    });
  return { ...withProgress(goal, walletCard), contributions };
}

// Goals still to reach come first, the nearest deadline first (no deadline last, then the newest goal).
// Completed goals come after them, the most recently changed first.
function byDeadline(a: ShownGoal, b: ShownGoal): number {
  if (a.completed !== b.completed) return a.completed ? 1 : -1;
  if (a.completed) return Number(b.updatedAt) - Number(a.updatedAt);
  if (a.deadline && b.deadline) return Number(a.deadline) - Number(b.deadline) || Number(b.createdAt) - Number(a.createdAt);
  if (a.deadline || b.deadline) return a.deadline ? -1 : 1;
  return Number(b.createdAt) - Number(a.createdAt);
}

// The list does not carry the history of every goal: the cards do not need it (GET /goals/:id has it).
export async function listGoals(userId: string, books = openBooks(userId)) {
  const [goals, wallets] = await together(books.goals, books.wallets);
  const walletCard = walletCards(wallets);
  return goals.map((goal) => withProgress(goal, walletCard)).sort(byDeadline);
}

export const getGoal = async (userId: string, id: string) => withHistory(userId, await findOwnedGoal(userId, id));

const noonOrNone = (day: string | null | undefined) => (day ? dayNoon(day) : null);

export async function createGoal(userId: string, { deadline, ...fields }: z.output<typeof newGoal>) {
  const goal = await Goal.create({ ...fields, userId, deadline: noonOrNone(deadline) });
  return withHistory(userId, goal);
}

// Replaces name, target, deadline and color. savedAmount and the history are left alone (the notes of the savings lines keep
// the name the goal had when they were made).
export async function updateGoal(userId: string, id: string, { version, deadline, ...fields }: z.output<typeof wholeGoal>) {
  const goal = await findOwnedGoal(userId, id);
  await checkVersion(goal, version, () => withHistory(userId, goal));
  await goal.set({ ...fields, deadline: noonOrNone(deadline) }).save();
  return withHistory(userId, goal);
}

// The goal and its savings lines go: its money is available again in its wallets, and the lines leave the expenses.
export async function deleteGoal(userId: string, id: string) {
  const goal = await findOwnedGoal(userId, id);
  await removeTransactions(userId, await Transaction.find({ userId, goalId: goal._id }).select("date"));
  await goal.deleteOne();
  return { _id: goal._id };
}
