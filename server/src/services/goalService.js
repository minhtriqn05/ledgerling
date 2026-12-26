import Goal from "../models/Goal.js";
import Transaction from "../models/Transaction.js";
import { cardsOf } from "../utils/cards.js";
import { httpError } from "../utils/httpError.js";
import { dayNoon } from "../utils/month.js";
import { walletOf } from "../utils/savingLines.js";
import { openBooks } from "./books.js";
import { WALLET_FIELDS } from "./walletService.js";

// Savings goals ("Tiết kiệm" in the app). Money is set aside for a goal from one wallet: it stays in the wallet (its
// balance does not change) but is no longer available there (walletService.js). How the money goes in and out is in
// contributionService.js.

export const goalNotFound = () => httpError(404, "Goal not found", "GOAL_NOT_FOUND");

// Filtering by userId as well means another user's goal looks like it does not exist (404)
export async function findOwnedGoal(userId, id) {
  const goal = await Goal.findOne({ _id: id, userId });
  if (!goal) throw goalNotFound();
  return goal;
}

// The wallet of a contribution as the API shows it, for the wallets of the user: (entry) => { _id, name, ... }. An entry
// made before savings came from wallets has none: its money is in the default wallet.
function walletCards(wallets) {
  const cardOf = cardsOf(wallets, WALLET_FIELDS);
  const { _id: defaultWalletId } = wallets.find((wallet) => wallet.isDefault);
  return (entry) => cardOf(walletOf(entry, defaultWalletId));
}

// The goal as the API returns it: the document, how far it is, and the wallets that hold its money
// ({ wallet, saved }, the most first; a wallet whose savings went back to 0 is left out).
// progress is a percent with 1 decimal, rounded down, so 100 always means the goal is reached (99.96% shows as 99.9).
// remaining never goes below 0, even when more than the target was saved. The history is only sent by withHistory.
function withProgress(goal, walletCard) {
  const held = new Map();
  for (const entry of goal.contributions) {
    const wallet = walletCard(entry);
    held.set(wallet, (held.get(wallet) ?? 0) + entry.amount);
  }
  const json = goal.toJSON();
  delete json.contributions;
  return {
    ...json,
    progress: Math.min(100, Math.floor((goal.savedAmount / goal.targetAmount) * 1000) / 10),
    remaining: Math.max(0, goal.targetAmount - goal.savedAmount),
    completed: goal.savedAmount >= goal.targetAmount,
    wallets: [...held]
      .map(([wallet, saved]) => ({ wallet, saved }))
      .filter(({ saved }) => saved !== 0)
      .sort((a, b) => b.saved - a.saved),
  };
}

// The goal with its history, newest first. Entries of the same day keep the order they were added in (last added first).
export async function withHistory(userId, goal) {
  const walletCard = walletCards(await openBooks(userId).wallets());
  const json = withProgress(goal, walletCard);
  json.contributions = goal.contributions
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => b.entry.date - a.entry.date || b.index - a.index)
    .map(({ entry }) => {
      const item = entry.toJSON();
      delete item.walletId;
      return { ...item, wallet: walletCard(entry) };
    });
  return json;
}

// Goals still to reach come first, the nearest deadline first (no deadline last, then the newest goal).
// Completed goals come after them, the most recently changed first.
function sortGoals(goals) {
  return goals.sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    if (a.completed) return b.updatedAt - a.updatedAt;
    if (a.deadline && b.deadline) return a.deadline - b.deadline || b.createdAt - a.createdAt;
    if (a.deadline || b.deadline) return a.deadline ? -1 : 1;
    return b.createdAt - a.createdAt;
  });
}

// The list does not carry the history of every goal: the cards do not need it (GET /goals/:id has it).
export async function listGoals(userId, books = openBooks(userId)) {
  const [goals, wallets] = await Promise.all([books.goals(), books.wallets()]);
  const walletCard = walletCards(wallets);
  return sortGoals(goals.map((goal) => withProgress(goal, walletCard)));
}

export async function getGoal(userId, id) {
  return withHistory(userId, await findOwnedGoal(userId, id));
}

export async function createGoal(userId, { name, targetAmount, deadline, color }) {
  const goal = await Goal.create({
    userId,
    name,
    targetAmount,
    deadline: deadline ? dayNoon(deadline) : null,
    color,
  });
  return withHistory(userId, goal);
}

// Replaces name, target, deadline and color. savedAmount and the history are left alone (the notes of the savings lines
// keep the name the goal had when they were made).
export async function updateGoal(userId, id, { name, targetAmount, deadline, color }) {
  const goal = await findOwnedGoal(userId, id);
  goal.set({ name, targetAmount, deadline: deadline ? dayNoon(deadline) : null, color });
  await goal.save();
  return withHistory(userId, goal);
}

// The goal and its savings lines go: its money is available again in its wallets, and the lines leave the expenses.
export async function deleteGoal(userId, id) {
  const goal = await findOwnedGoal(userId, id);
  await goal.deleteOne();
  await Transaction.deleteMany({ userId, goalId: goal._id });
  return { _id: goal._id };
}
