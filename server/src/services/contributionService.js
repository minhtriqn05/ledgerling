import mongoose from "mongoose";
import Goal from "../models/Goal.js";
import Transaction from "../models/Transaction.js";
import { VND } from "../utils/currency.js";
import { httpError } from "../utils/httpError.js";
import { isOnlyDuplicates } from "../utils/mongoErrors.js";
import { dayNoon, todayInVietnam } from "../utils/month.js";
import { lineAmounts, walletOf } from "../utils/savingLines.js";
import { savingNote } from "../utils/savingNotes.js";
import { findSystemCategory } from "./categoryService.js";
import { ensureDefaultWallet } from "./defaultWallet.js";
import { findOwnedGoal, goalNotFound, withHistory } from "./goalService.js";
import { notifyGoalCompleted } from "./notificationService.js";
import { findOwnedWallet, findUsableWallet, getWallet } from "./walletService.js";

// The money that goes into a savings goal and comes out of it. Each deposit or withdrawal is a contribution of the goal,
// and also a savings line in the expenses with the same _id, so it counts in the total expense of its month; a withdrawal
// is a negative line, which takes the money out of the savings part of the expenses again.
// The contributions are what the rules are checked on: one atomic update checks and changes a goal, so two requests at
// the same moment can never take out the same money. The lines follow from them (matchLines).

// How often matchLines corrects the lines at most. Once is enough, unless other requests change the goal at that moment.
const MATCH_PASSES = 5;

// A filter for an update of a goal: it holds at least this amount in this wallet. MongoDB works it out inside the update
// ($expr), so the check and the change happen together. walletId and defaultWalletId are ObjectIds.
function holdsAtLeast(amount, walletId, defaultWalletId) {
  const held = {
    $sum: {
      $map: {
        input: {
          $filter: {
            input: "$contributions",
            as: "entry",
            cond: { $eq: [{ $ifNull: ["$$entry.walletId", defaultWalletId] }, walletId] },
          },
        },
        as: "entry",
        in: "$$entry.amount",
      },
    },
  };
  return { $expr: { $gte: [held, amount] } };
}

const tooMuchSaving = () => httpError(400, "You cannot set aside more than the money available in this wallet", "SAVING_TOO_MUCH");
const contributionNotFound = () => httpError(404, "Contribution not found", "CONTRIBUTION_NOT_FOUND");
const tooMuchWithdrawal = () => httpError(400, "You cannot withdraw more than the saved amount", "WITHDRAW_TOO_MUCH");

// Creates the savings line of a contribution. Another request may have made it at the same moment (matchLines): then the
// one that is there stays, and the next pass of matchLines checks its amount.
async function createLine(userId, goal, entry, { amount, note }, language) {
  const category = await findSystemCategory(userId, "saving", null, language);
  try {
    await Transaction.create({
      _id: entry._id,
      userId,
      categoryId: category._id,
      walletId: entry.walletId,
      goalId: goal._id,
      type: "expense",
      amount,
      currency: VND,
      note,
      date: entry.date,
    });
  } catch (err) {
    if (!isOnlyDuplicates(err)) throw err;
  }
}

// Makes the savings lines of a goal agree with its contributions (utils/savingLines.js): creates the missing ones,
// corrects the ones with another amount and deletes the ones whose contribution is gone. Then it reads both again, until
// there is nothing left to change: when requests change a goal at the same moment, the last one to write leaves the right
// lines. The lines are read before the goal, so a line without a contribution is always an old one, never one that is
// just being added. Returns the goal as it is now, or null when it was deleted (then its lines go too).
async function matchLines(userId, goalId, defaultWalletId, language) {
  let goal = null;
  for (let pass = 0; pass < MATCH_PASSES; pass += 1) {
    const lines = await Transaction.find({ userId, goalId }).select("amount").lean();
    goal = await Goal.findOne({ _id: goalId, userId });
    if (!goal) {
      await Transaction.deleteMany({ userId, goalId });
      return null;
    }
    const saved = new Map(lines.map((line) => [String(line._id), line.amount]));
    const wanted = lineAmounts(goal.contributions, defaultWalletId);
    const old = lines.filter((line) => !wanted.get(String(line._id))).map((line) => line._id);
    const wrong = goal.contributions.filter((entry) => {
      const amount = wanted.get(String(entry._id));
      return amount !== 0 && amount !== saved.get(String(entry._id));
    });
    if (old.length === 0 && wrong.length === 0) return goal;

    if (old.length > 0) await Transaction.deleteMany({ _id: { $in: old }, userId, goalId });
    for (const entry of wrong) {
      const amount = wanted.get(String(entry._id));
      const note = savingNote({ amount, goalName: goal.name, language, note: entry.note });
      if (saved.has(String(entry._id))) await Transaction.updateOne({ _id: entry._id, userId, goalId }, { $set: { amount, note } });
      else await createLine(userId, goal, entry, { amount, note }, language);
    }
  }
  return goal;
}

// Undoes a contribution that was just added, with its savings line. Returns false when nothing was undone: the money of
// a deposit was withdrawn again at the same moment, so without the deposit the goal would hold less than nothing.
async function undoContribution(userId, goalId, contribution, defaultWalletId, language) {
  const { modifiedCount } = await Goal.updateOne(
    {
      _id: goalId,
      userId,
      "contributions._id": contribution._id,
      ...holdsAtLeast(contribution.amount, contribution.walletId, defaultWalletId),
    },
    { $inc: { savedAmount: -contribution.amount }, $pull: { contributions: { _id: contribution._id } } }
  );
  if (modifiedCount === 0) return false;
  await matchLines(userId, goalId, defaultWalletId, language);
  return true;
}

// Sets money aside (amount > 0) or takes it back (amount < 0), in one wallet (the default wallet when none is named).
// - A deposit cannot be more than the money available in the wallet, and the wallet must not be archived.
// - A withdrawal cannot be more than what this goal holds in that wallet. The filter of the update only matches while
//   that is true, so the check and the change happen together, and $inc never loses an addition.
// The savings line gets the note "Tiết kiệm 2.000.000đ cho Macbook" (in the user's language) with the user's own note
// after it; if it cannot be saved, the contribution is taken back. Returns the goal with its new savedAmount and history.
export async function addContribution(userId, id, { amount, note, date, walletId }, language) {
  const goal = await findOwnedGoal(userId, id);
  const isDeposit = amount > 0;
  const defaultWallet = await ensureDefaultWallet(userId);
  let wallet = defaultWallet;
  if (walletId) wallet = isDeposit ? await findUsableWallet(userId, walletId) : await findOwnedWallet(userId, walletId);
  if (isDeposit && amount > (await getWallet(userId, wallet._id)).available) throw tooMuchSaving();

  const contribution = { _id: new mongoose.Types.ObjectId(), amount, note, date: dayNoon(date ?? todayInVietnam()), walletId: wallet._id };
  const updated = await Goal.findOneAndUpdate(
    { _id: goal._id, userId, ...(isDeposit ? {} : holdsAtLeast(-amount, wallet._id, defaultWallet._id)) },
    { $inc: { savedAmount: amount }, $push: { contributions: contribution } },
    { returnDocument: "after" }
  );
  // No match: the withdrawal is bigger than what the goal holds in that wallet (or the goal was deleted meanwhile)
  if (!updated) {
    await findOwnedGoal(userId, id);
    throw tooMuchWithdrawal();
  }

  let current;
  try {
    current = await matchLines(userId, goal._id, defaultWallet._id, language);
  } catch (err) {
    await undoContribution(userId, goal._id, contribution, defaultWallet._id, language);
    throw err;
  }
  // The goal was deleted at the same moment
  if (!current) throw goalNotFound();

  // Two deposits at the same moment can both pass the check of the available money. It is made again now that the
  // money is set aside: a deposit that finds the wallet below 0 is undone and refused (both can be: nothing is lost,
  // and the user sends it again).
  if (isDeposit && (await getWallet(userId, wallet._id)).available < 0) {
    if (await undoContribution(userId, goal._id, contribution, defaultWallet._id, language)) throw tooMuchSaving();
  }

  await notifyGoalCompleted(userId, updated, amount);
  return withHistory(userId, current);
}

// Takes back a contribution that was entered by mistake, with its savings line, and undoes its effect.
// - Taking back a deposit lowers what the goal holds in its wallet, which must not go below 0 (the money may have been
//   withdrawn already): DEPOSIT_IN_USE. One update checks and changes the goal, and only if the entry still exists with
//   this amount, so deleting the same entry twice at the same moment takes it back only once.
// - Taking back a withdrawal sets the money aside again, so the wallet must still have it available: SAVING_TOO_MUCH.
//   Like for a deposit, this is checked again after the change: then the withdrawal is put back in its place, unless the
//   goal does not hold that money any more (another withdrawal at the same moment took it, which made it available again).
// language is for the notes of the lines that have to be written again (matchLines).
export async function removeContribution(userId, id, contributionId, language) {
  const goal = await findOwnedGoal(userId, id);
  const contribution = goal.contributions.id(contributionId);
  if (!contribution) throw contributionNotFound();

  const defaultWallet = await ensureDefaultWallet(userId);
  const walletId = new mongoose.Types.ObjectId(walletOf(contribution, defaultWallet._id));
  if (contribution.amount < 0 && (await getWallet(userId, walletId)).available + contribution.amount < 0) {
    throw tooMuchSaving();
  }

  const updated = await Goal.findOneAndUpdate(
    {
      _id: id,
      userId,
      contributions: { $elemMatch: { _id: contribution._id, amount: contribution.amount } },
      ...holdsAtLeast(contribution.amount, walletId, defaultWallet._id),
    },
    { $inc: { savedAmount: -contribution.amount }, $pull: { contributions: { _id: contribution._id } } },
    { returnDocument: "after" }
  );
  if (!updated) {
    // No match: someone deleted it first (404), or the money of this deposit was already withdrawn (400)
    const current = await findOwnedGoal(userId, id);
    if (!current.contributions.id(contribution._id)) throw contributionNotFound();
    throw httpError(400, "Deleting this deposit would make the saved amount negative", "DEPOSIT_IN_USE");
  }
  if (contribution.amount < 0 && (await getWallet(userId, walletId)).available < 0) {
    const place = goal.contributions.findIndex((entry) => entry._id.equals(contribution._id));
    const { modifiedCount } = await Goal.updateOne(
      { _id: goal._id, userId, ...holdsAtLeast(-contribution.amount, walletId, defaultWallet._id) },
      { $inc: { savedAmount: contribution.amount }, $push: { contributions: { $each: [contribution], $position: place } } }
    );
    if (modifiedCount > 0) {
      await matchLines(userId, goal._id, defaultWallet._id, language);
      throw tooMuchSaving();
    }
  }
  const current = await matchLines(userId, goal._id, defaultWallet._id, language);
  if (!current) throw goalNotFound();
  return withHistory(userId, current);
}
