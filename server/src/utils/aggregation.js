import mongoose from "mongoose";
import { VIETNAM_TIMEZONE, monthRange } from "./month.js";

// The parts that the aggregation pipelines share (stats, reports, wallets, budgets, notifications, the Admin page).

// aggregate() does not cast types like find() does: the id from the token is a string and must become an ObjectId,
// otherwise $match finds nothing
export const toObjectId = (id) => new mongoose.Types.ObjectId(id);

// The transactions of a user in some months ("2026-10"), the last one included. Only transactions in one currency are ever
// summed, so 10 USD is never added as 10 VND. `owner` is an ObjectId.
export const inMonths = (owner, first, last, currency) => ({
  userId: owner,
  currency,
  date: { $gte: monthRange(first).from, $lt: monthRange(last).to },
});

// The month ("2026-10") or the day ("2026-10-31") of a date field like "$date". Read in Vietnam time, so 23:30 on the 31st
// stays in October and 00:30 on the 1st (still the day before in UTC) counts in the new month.
export const monthOf = (date) => ({ $dateToString: { format: "%Y-%m", date, timezone: VIETNAM_TIMEZONE } });
export const dayOf = (date) => ({ $dateToString: { format: "%Y-%m-%d", date, timezone: VIETNAM_TIMEZONE } });

// true for a savings line: the expense made when money is set aside for a savings goal (it has a goalId). It counts in
// the expenses, but the money is still in its wallet: it was not really spent. A line that took money back is negative.
const IS_SAVING_LINE = { $ne: [{ $type: "$goalId" }, "missing"] };
// true for a transaction that a recurring rule created
const IS_FROM_RULE = { $ne: [{ $type: "$recurringRuleId" }, "missing"] };

// The sum of the amounts for which `condition` is true, inside a $group
export const sumIf = (condition) => ({ $sum: { $cond: [condition, "$amount", 0] } });

// The three sums most pages need. A debt transaction is neither income nor expense, so it is in none of them; saving is the
// part of the expense that was set aside for savings goals.
export const INCOME = sumIf({ $eq: ["$type", "income"] });
export const EXPENSE = sumIf({ $eq: ["$type", "expense"] });
export const SAVING = sumIf(IS_SAVING_LINE);
export const FROM_RULES = sumIf(IS_FROM_RULE);
export const LARGEST_OTHER = { $max: { $cond: [IS_FROM_RULE, 0, "$amount"] } };

// One entry per label (the days or the months of a chart), in their order: { [name]: label, ...the numbers of its row }.
// A $group has no row for a day without transactions, so that one gets `empty`.
export function fillGaps(name, labels, rows, empty) {
  const numbers = new Map(rows.map(({ _id, ...row }) => [_id, row]));
  return labels.map((label) => ({ [name]: label, ...empty, ...numbers.get(label) }));
}
