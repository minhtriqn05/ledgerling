import type { Model } from "mongoose";
import Event from "../../core/events/Event.ts";
import KeptAnswer from "../../core/http/KeptAnswer.ts";
import ResetLink from "../auth/ResetLink.ts";
import Budget from "../budgets/Budget.ts";
import Category from "../categories/Category.ts";
import Debt from "../debts/Debt.ts";
import LedgerMonth from "../ledger/LedgerMonth.ts";
import Notification from "../notifications/Notification.ts";
import PushDevice from "../push/PushDevice.ts";
import RecurringRule from "../recurring/RecurringRule.ts";
import Goal from "../savings/Goal.ts";
import Transaction from "../transactions/Transaction.ts";
import TransactionTemplate from "../transactions/TransactionTemplate.ts";
import Transfer from "../wallets/Transfer.ts";
import Wallet from "../wallets/Wallet.ts";

// Every collection that holds documents of a user (by userId). A new one belongs here: deleting an account must leave
// nothing behind, and making the demo account again starts from nothing.
export const OWNED_MODELS = {
  categories: Category,
  transactions: Transaction,
  budgets: Budget,
  recurringRules: RecurringRule,
  goals: Goal,
  templates: TransactionTemplate,
  notifications: Notification,
  wallets: Wallet,
  transfers: Transfer,
  debts: Debt,
};
// What the server keeps about them for itself
const BEHIND_THEM = [LedgerMonth, Event, KeptAnswer, ResetLink, PushDevice];

// One after the other: it is part of a change (core/db/change.ts). The number of the last write (core/db/AccountState.ts) stays
// for an account that goes on: starting again at 1, it would name an older answer that a device still keeps.
export async function deleteOwned(userId: string) {
  for (const model of [...Object.values(OWNED_MODELS), ...BEHIND_THEM] as unknown as Model<unknown>[]) await model.deleteMany({ userId });
}
