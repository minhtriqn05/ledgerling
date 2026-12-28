import { change, together } from "../../../core/db/change.ts";
import Budget from "../../budgets/Budget.ts";
import Category from "../../categories/Category.ts";
import Debt from "../../debts/Debt.ts";
import RecurringRule from "../../recurring/RecurringRule.ts";
import Goal from "../../savings/Goal.ts";
import Transaction from "../../transactions/Transaction.ts";
import TransactionTemplate from "../../transactions/TransactionTemplate.ts";
import Transfer from "../../wallets/Transfer.ts";
import Wallet from "../../wallets/Wallet.ts";
import User from "../User.ts";
import { getCurrentUser } from "../userService.ts";
import { BACKUP_VERSION } from "./backupSchema.ts";

// The transactions for the file below, a few hundred at a time: ten years of them as full documents do not fit into the memory of
// the free server.
async function allTransactions(userId: string) {
  const cursor = Transaction.find({ userId })
    .sort({ date: -1, _id: -1 })
    .populate([
      { path: "categoryId", select: "name type" },
      { path: "walletId", select: "name type" },
      { path: "debtId", select: "person kind" },
      { path: "goalId", select: "name" },
    ])
    .cursor({ batchSize: 500 });
  const rows: object[] = [];
  for await (const transaction of cursor) rows.push(transaction.toJSON());
  return rows;
}

// Settings says when the last copy was made
const noteBackup = (userId: string) => change(userId, () => User.updateOne({ _id: userId }, { $set: { lastBackupAt: new Date() } }));

// Everything the user owns, as one JSON document the user can keep. No password hash (User.toJSON removes it).
// categoryId is populated so the file is readable on its own; the toJSON of each model renames it to "category". _id decides
// between documents of the same moment, so two exports of the same data have the same order. A debt or a savings line names
// its debt or goal; their own documents are in `debts` and `goals`.
export async function exportData({ id: userId, isDemo }: { id: string; isDemo: boolean }) {
  if (!isDemo) await noteBackup(userId);
  const CATEGORY = { path: "categoryId", select: "name type" };
  const WALLET = "name type";
  const [profile, categories, transactions, budgets, recurringRules, goals, templates, wallets, transfers, debts] = await together(
    () => getCurrentUser(userId),
    () => Category.find({ userId }).sort({ type: 1, name: 1 }),
    () => allTransactions(userId),
    () => Budget.find({ userId }).sort({ month: -1, _id: 1 }).populate(CATEGORY),
    () => RecurringRule.find({ userId }).sort({ nextRunDate: 1, _id: 1 }).populate([CATEGORY, { path: "walletId", select: WALLET }]),
    () => Goal.find({ userId }).sort({ createdAt: 1, _id: 1 }),
    () => TransactionTemplate.find({ userId }).sort({ name: 1 }).populate(CATEGORY),
    () => Wallet.find({ userId }).sort({ createdAt: 1, _id: 1 }),
    () => Transfer.find({ userId }).sort({ date: -1, _id: -1 }).populate([{ path: "fromWalletId", select: WALLET }, { path: "toWalletId", select: WALLET }]),
    () => Debt.find({ userId }).sort({ createdAt: 1, _id: 1 })
  );
  return { version: BACKUP_VERSION, exportedAt: new Date().toISOString(), profile, categories, transactions, budgets, recurringRules, goals, templates, wallets, transfers, debts };
}
