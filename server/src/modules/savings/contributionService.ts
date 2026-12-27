import mongoose from "mongoose";
import type { z } from "zod";
import { fail } from "../../core/errors.ts";
import { say } from "../../core/events/events.ts";
import type { Language } from "../../core/languages.ts";
import { VND } from "../../core/money/currency.ts";
import { dayNoon, todayInVietnam } from "../../core/time/month.ts";
import { findSystemCategory } from "../categories/categoryService.ts";
import { addTransaction, changeTransaction, removeTransactions } from "../ledger/store.ts";
import Transaction from "../transactions/Transaction.ts";
import { ensureDefaultWallet } from "../wallets/defaultWallet.ts";
import { findOwnedWallet, findUsableWallet, getWallet } from "../wallets/walletService.ts";
import type { GoalDocument } from "./Goal.ts";
import type { newContribution } from "./goalSchema.ts";
import { findOwnedGoal, withHistory } from "./goalService.ts";
import { heldIn, lineAmounts, walletOf } from "./savingLines.ts";
import { savingNote } from "./savingNotes.ts";

// The money that goes into a savings goal and comes out of it. Each deposit or withdrawal is a contribution of the goal, and
// also a savings line in the expenses with the same _id, so it counts in the total expense of its month; a withdrawal is a
// negative line, which takes the money out of the savings part of the expenses again.

const tooMuchSaving = () => fail("SAVING_TOO_MUCH", "You cannot set aside more than the money available in this wallet");

// After a change of the contributions: the saved amount is their sum again, and the savings lines agree with them
// (savingLines.ts). A line that is missing is made, one with another amount is corrected, one without a contribution goes.
async function saveContributions(userId: string, goal: GoalDocument, defaultWalletId: unknown, language: Language) {
  goal.savedAmount = goal.contributions.reduce((sum, { amount }) => sum + amount, 0);
  await goal.save();

  const lines = new Map((await Transaction.find({ userId, goalId: goal._id })).map((line) => [line.id as string, line]));
  const wanted = lineAmounts(goal.contributions, defaultWalletId);
  await removeTransactions(userId, [...lines.values()].filter((line) => !wanted.get(line.id)));
  for (const entry of goal.contributions) {
    const id = String(entry._id);
    const amount = wanted.get(id) ?? 0;
    const line = lines.get(id);
    if (amount === 0 || line?.amount === amount) continue;
    const note = savingNote({ amount, goalName: goal.name, language, note: entry.note });
    if (line) {
      await changeTransaction(line, { amount, note });
    } else {
      const category = await findSystemCategory(userId, "saving", null, language);
      const own = { _id: entry._id, userId, goalId: goal._id, categoryId: category._id, walletId: entry.walletId };
      await addTransaction({ ...own, type: "expense", amount, currency: VND, note, date: entry.date });
    }
  }
}

// Sets money aside (amount > 0) or takes it back (amount < 0), in one wallet (the default wallet when none is named).
// - A deposit cannot be more than the money available in the wallet, and the wallet must not be archived.
// - A withdrawal cannot be more than what this goal holds in that wallet.
// The savings line gets the note "Tiết kiệm 2.000.000đ cho Macbook" (in the user's language) with the user's own note after
// it. Returns the goal with its new savedAmount and history.
export async function addContribution(userId: string, id: string, { amount, note, date, walletId }: z.output<typeof newContribution>, language: Language) {
  const goal = await findOwnedGoal(userId, id);
  const isDeposit = amount > 0;
  const defaultWallet = await ensureDefaultWallet(userId);
  const chosen = isDeposit ? findUsableWallet : findOwnedWallet;
  const wallet = walletId ? await chosen(userId, walletId) : defaultWallet;
  if (isDeposit && amount > (await getWallet(userId, wallet.id)).available) throw tooMuchSaving();
  if (!isDeposit && -amount > heldIn(goal.contributions, wallet._id, defaultWallet._id)) {
    throw fail("WITHDRAW_TOO_MUCH", "You cannot withdraw more than the saved amount");
  }

  const wasReached = goal.savedAmount >= goal.targetAmount;
  const day = date ?? todayInVietnam();
  const _id = new mongoose.Types.ObjectId();
  goal.contributions.push({ _id, amount, note: note ?? "", date: dayNoon(day), walletId: wallet._id });
  await saveContributions(userId, goal, defaultWallet._id, language);
  if (!wasReached && goal.savedAmount >= goal.targetAmount) say("reached", { goalId: goal.id, contributionId: String(_id) });
  return withHistory(userId, goal);
}

// Takes back a contribution that was entered by mistake, with its savings line, and undoes its effect.
// - Taking back a deposit lowers what the goal holds in its wallet, which must not go below 0 (the money may have been
//   withdrawn already): DEPOSIT_IN_USE.
// - Taking back a withdrawal sets the money aside again, so the wallet must still have it available: SAVING_TOO_MUCH.
// language is for the notes of the lines that have to be written again.
export async function removeContribution(userId: string, id: string, contributionId: string, language: Language) {
  const goal = await findOwnedGoal(userId, id);
  const contribution = goal.contributions.id(contributionId);
  if (!contribution) throw fail("CONTRIBUTION_NOT_FOUND", "Contribution not found");

  const { amount } = contribution;
  const defaultWallet = await ensureDefaultWallet(userId);
  const walletId = walletOf(contribution, defaultWallet._id);
  if (amount > 0 && amount > heldIn(goal.contributions, walletId, defaultWallet._id)) {
    throw fail("DEPOSIT_IN_USE", "Deleting this deposit would make the saved amount negative");
  }
  if (amount < 0 && -amount > (await getWallet(userId, walletId)).available) throw tooMuchSaving();

  goal.contributions.pull(contribution._id);
  await saveContributions(userId, goal, defaultWallet._id, language);
  return withHistory(userId, goal);
}
