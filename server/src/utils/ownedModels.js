import Budget from "../models/Budget.js";
import Category from "../models/Category.js";
import Debt from "../models/Debt.js";
import Goal from "../models/Goal.js";
import Notification from "../models/Notification.js";
import RecurringRule from "../models/RecurringRule.js";
import Transaction from "../models/Transaction.js";
import TransactionTemplate from "../models/TransactionTemplate.js";
import Transfer from "../models/Transfer.js";
import Wallet from "../models/Wallet.js";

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

export const deleteOwned = (userId) =>
  Promise.all(Object.values(OWNED_MODELS).map((model) => model.deleteMany({ userId })));
