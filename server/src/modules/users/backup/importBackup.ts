import type { Model, Types } from "mongoose";
import { OnlyLooked, change } from "../../../core/db/change.ts";
import type { Language } from "../../../core/languages.ts";
import { rebuildLedger } from "../../ledger/ledger.ts";
import { addTransactions, addTransfers } from "../../ledger/store.ts";
import Budget from "../../budgets/Budget.ts";
import { addMissingDefaults } from "../../categories/categoryService.ts";
import { DEFAULT_CATEGORIES } from "../../categories/defaultCategories.ts";
import Debt from "../../debts/Debt.ts";
import RecurringRule from "../../recurring/RecurringRule.ts";
import Goal from "../../savings/Goal.ts";
import Transaction from "../../transactions/Transaction.ts";
import TransactionTemplate from "../../transactions/TransactionTemplate.ts";
import { ensureDefaultWallet } from "../../wallets/defaultWallet.ts";
import Transfer from "../../wallets/Transfer.ts";
import { deleteOwned } from "../ownedModels.ts";
import type { Backup } from "./backupSchema.ts";
import { checkBackup } from "./checkBackup.ts";
import { newIdIn } from "./ids.ts";
import { placeCategories, placeWallets, type Places } from "./places.ts";

// Makes everything of a backup again, in one change: a file that breaks somewhere leaves the account as it was.

const KINDS = ["transactions", "wallets", "categories", "budgets", "debts", "goals", "recurringRules", "templates", "transfers"] as const;
type Counts = Record<(typeof KINDS)[number], number>;

interface Target {
  userId: string;
  file: Backup;
  categories: Places;
  wallets: Places;
  newId: (old: string) => string;
}

// What of a list is not there yet, under its own id or under the one it got the last time
async function missing<Item extends { _id: string }>({ userId, newId }: Target, model: unknown, items: readonly Item[]) {
  const rows = await (model as Model<{ userId: unknown }>).find({ userId }).select("_id").lean<{ _id: Types.ObjectId }[]>();
  const known = new Set(rows.map(({ _id }) => String(_id)));
  return items.filter(({ _id }) => !known.has(_id) && !known.has(newId(_id)));
}

// What belongs to a debt or a goal comes along with it, and only then: a payment that was deleted here must not be paid twice
async function addDebts(target: Target) {
  const { userId, file, newId } = target;
  const debts = await missing(target, Debt, file.debts);
  await Debt.insertMany(debts.map(({ _id, ...fields }) => ({ ...fields, _id: newId(_id), userId })));
  return new Set(debts.map(({ _id }) => _id));
}

async function addGoals(target: Target) {
  const { userId, file, newId, wallets } = target;
  const goals = await missing(target, Goal, file.goals);
  await Goal.insertMany(
    goals.map(({ _id, contributions, ...fields }) => ({
      ...fields,
      _id: newId(_id),
      userId,
      savedAmount: contributions.reduce((sum, { amount }) => sum + amount, 0),
      contributions: contributions.map(({ _id: id, walletId, ...rest }) => ({ ...rest, _id: newId(id), ...(walletId && { walletId: wallets.get(walletId) }) })),
    }))
  );
  return new Set(goals.map(({ _id }) => _id));
}

const AT_ONCE = 1000;

async function addLines(target: Target, debts: Set<string>, goals: Set<string>) {
  const { userId, file, newId, categories, wallets } = target;
  const typeOf = new Map(file.categories.map(({ _id, type, debtKind }) => [_id, { type, debtKind }]));
  const lines = (await missing(target, Transaction, file.transactions)).filter(({ debt, goal }) => (!debt || debts.has(debt._id)) && (!goal || goals.has(goal._id)));
  for (let start = 0; start < lines.length; start += AT_ONCE) {
    await addTransactions(
      lines.slice(start, start + AT_ONCE).map(({ _id, category, wallet, debt, goal, recurringRuleId, ...fields }) => {
        const { type, debtKind } = typeOf.get(category._id)!;
        return {
          ...fields,
          _id: newId(_id) as unknown as Types.ObjectId,
          userId,
          categoryId: categories.get(category._id)!,
          type: type === "saving" ? "expense" : type,
          ...(wallet && { walletId: wallets.get(wallet._id)! }),
          ...(debt && { debtId: newId(debt._id), debtKind: debtKind! }),
          ...(goal && { goalId: newId(goal._id) }),
          ...(recurringRuleId && { recurringRuleId: newId(recurringRuleId) }),
        };
      })
    );
  }
  return lines.length;
}

async function addTheRest(target: Target) {
  const { userId, file, newId, categories, wallets } = target;
  const placed = <Item extends { _id: string; category: { _id: string } }>({ _id, category, ...fields }: Item) => ({
    ...fields,
    _id: newId(_id),
    userId,
    categoryId: categories.get(category._id),
  });

  const transfers = await missing(target, Transfer, file.transfers);
  await addTransfers(transfers.map(({ _id, from, to, ...fields }) => ({ ...fields, _id: newId(_id) as unknown as Types.ObjectId, userId, fromWalletId: wallets.get(from._id)!, toWalletId: wallets.get(to._id)! })));

  const limits = await Budget.find({ userId }).select("categoryId month").lean();
  const taken = new Set(limits.map(({ categoryId, month }) => `${String(categoryId)} ${month}`));
  const budgets = (await missing(target, Budget, file.budgets)).filter(({ category, month }) => {
    const place = `${String(categories.get(category._id))} ${month}`;
    return !taken.has(place) && taken.add(place);
  });
  await Budget.insertMany(budgets.map(placed));

  const recurringRules = await missing(target, RecurringRule, file.recurringRules);
  await RecurringRule.insertMany(recurringRules.map(({ wallet, ...rule }) => ({ ...placed(rule), ...(wallet && { walletId: wallets.get(wallet._id) }) })));
  const templates = await missing(target, TransactionTemplate, file.templates);
  await TransactionTemplate.insertMany(templates.map(placed));
  return { transfers: transfers.length, budgets: budgets.length, recurringRules: recurringRules.length, templates: templates.length };
}

async function bringIn(userId: string, file: Backup): Promise<Counts> {
  const wallets = await placeWallets(userId, file);
  const categories = await placeCategories(userId, file);
  const target: Target = { userId, file, categories: categories.places, wallets: wallets.places, newId: newIdIn(userId) };
  const debts = await addDebts(target);
  const goals = await addGoals(target);
  const transactions = await addLines(target, debts, goals);
  return { transactions, wallets: wallets.added, categories: categories.added, debts: debts.size, goals: goals.size, ...(await addTheRest(target)) };
}

interface Wishes {
  mode: "merge" | "replace";
  preview: boolean;
  backup: Backup;
}

const countsOf = (file: Backup) => Object.fromEntries(KINDS.map((kind) => [kind, file[kind].length])) as Counts;

// A preview does everything and then keeps nothing, so it cannot promise something else than what happens afterwards
export function importBackup(userId: string, language: Language, { mode, preview, backup: file }: Wishes) {
  checkBackup(file);
  return change(userId, async () => {
    if (mode === "replace") await deleteOwned(userId);
    const added = await bringIn(userId, file);
    const answer = { exportedAt: file.exportedAt, inFile: countsOf(file), added };
    if (preview) throw new OnlyLooked(answer);
    // What every account needs, also when the file lacks it. Another default that is not there was deleted by its owner.
    await addMissingDefaults(userId, language, DEFAULT_CATEGORIES.filter(({ system }) => system));
    await ensureDefaultWallet(userId, language);
    await rebuildLedger(userId);
    return answer;
  });
}
