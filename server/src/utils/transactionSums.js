// Parts of the aggregation pipelines that add up transactions (stats, reports, wallets).

// true for a savings line: the expense made when money is set aside for a savings goal (it has a goalId). It counts in
// the expenses, but the money is still in its wallet: it was not really spent. A line that took money back is negative.
export const IS_SAVING_LINE = { $ne: [{ $type: "$goalId" }, "missing"] };

// The sum of the amounts for which `condition` is true, inside a $group
export const sumIf = (condition) => ({ $sum: { $cond: [condition, "$amount", 0] } });
