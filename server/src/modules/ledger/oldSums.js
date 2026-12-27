import { VND } from "../../core/money/currency.ts";
import { VIETNAM_TIMEZONE } from "../../core/time/month.ts";
import Transaction from "../transactions/Transaction.ts";
import Transfer from "../wallets/Transfer.ts";

// For ledger.test.js only: the sums as the app worked them out before it had a ledger. MongoDB adds up the transactions
// themselves, with the pipelines of that time. The ledger has to come to the same numbers, to the last đồng.

const monthOf = (date) => ({ $dateToString: { format: "%Y-%m", date, timezone: VIETNAM_TIMEZONE } });
const dayOf = (date) => ({ $dateToString: { format: "%Y-%m-%d", date, timezone: VIETNAM_TIMEZONE } });
const sumIf = (condition) => ({ $sum: { $cond: [condition, "$amount", 0] } });
const IS_SAVING_LINE = { $ne: [{ $type: "$goalId" }, "missing"] };
const IS_FROM_RULE = { $ne: [{ $type: "$recurringRuleId" }, "missing"] };
const INCOME = sumIf({ $eq: ["$type", "income"] });
const EXPENSE = sumIf({ $eq: ["$type", "expense"] });
const SAVING = sumIf(IS_SAVING_LINE);

const walletRows = (owner) =>
  Transaction.aggregate([
    { $match: { userId: owner, currency: VND } },
    {
      $group: {
        _id: { $ifNull: ["$walletId", null] },
        income: INCOME,
        expense: EXPENSE,
        savingLines: SAVING,
        debtIn: sumIf({ $in: ["$debtKind", ["borrow", "collect"]] }),
        debtOut: sumIf({ $in: ["$debtKind", ["lend", "repay"]] }),
      },
    },
  ]);

const TRANSFER_ENDS = [
  { walletId: "$fromWalletId", side: "transfersOut" },
  { walletId: "$toWalletId", side: "transfersIn" },
];
const transferRows = (owner) =>
  Transfer.aggregate([
    { $match: { userId: owner } },
    { $project: { amount: 1, ends: TRANSFER_ENDS } },
    { $unwind: "$ends" },
    { $group: { _id: "$ends", total: { $sum: "$amount" } } },
  ]);

const monthRows = (owner) =>
  Transaction.aggregate([
    { $match: { userId: owner } },
    { $group: { _id: { month: monthOf("$date"), currency: "$currency" }, income: INCOME, expense: EXPENSE, saving: SAVING, count: { $sum: 1 } } },
  ]);

const dayRows = (owner) =>
  Transaction.aggregate([
    { $match: { userId: owner, type: "expense" } },
    { $group: { _id: { day: dayOf("$date"), currency: "$currency" }, expense: { $sum: "$amount" }, saving: SAVING } },
  ]);

const spendingRows = (owner) =>
  Transaction.aggregate([
    { $match: { userId: owner, type: "expense" } },
    {
      $group: {
        _id: { categoryId: "$categoryId", month: monthOf("$date"), currency: "$currency" },
        expense: { $sum: "$amount" },
        days: { $addToSet: dayOf("$date") },
        fromRules: sumIf(IS_FROM_RULE),
        largestOther: { $max: { $cond: [IS_FROM_RULE, 0, "$amount"] } },
      },
    },
  ]);

const tagRows = (owner) =>
  Transaction.aggregate([
    { $match: { userId: owner, type: "expense" } },
    { $unwind: "$tags" },
    { $group: { _id: { tag: "$tags", month: monthOf("$date"), currency: "$currency" }, expense: { $sum: "$amount" }, count: { $sum: 1 } } },
  ]);

export async function oldSums(owner) {
  const wallets = {};
  const wallet = (id) => (wallets[String(id)] ??= { income: 0, expense: 0, debtIn: 0, debtOut: 0, transfersIn: 0, transfersOut: 0 });
  for (const { _id, savingLines, expense, ...sums } of await walletRows(owner)) Object.assign(wallet(_id), sums, { expense: expense - savingLines });
  for (const { _id, total } of await transferRows(owner)) wallet(_id.walletId)[_id.side] = total;

  const table = (rows, name, fields) => Object.fromEntries(rows.map((row) => [name(row._id), fields(row)]));
  return {
    wallets,
    months: table(await monthRows(owner), ({ month, currency }) => `${month} ${currency}`, ({ income, expense, saving, count }) => ({ income, expense, saving, count })),
    days: table(await dayRows(owner), ({ day, currency }) => `${day} ${currency}`, ({ expense, saving }) => ({ expense, saving })),
    categories: table(await spendingRows(owner), ({ month, currency, categoryId }) => `${month} ${currency} ${categoryId}`, ({ expense, days, fromRules, largestOther }) => ({ expense, spentOn: days.length, paidOnce: fromRules + Math.max(0, largestOther) })),
    tags: table(await tagRows(owner), ({ month, currency, tag }) => `${month} ${currency} ${tag}`, ({ expense, count }) => ({ expense, count })),
  };
}
