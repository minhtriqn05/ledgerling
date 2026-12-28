import { fail } from "../../../core/errors.ts";
import { PAYMENT_KIND_OF } from "../../debts/debtKinds.ts";
import type { Backup } from "./backupSchema.ts";

// What the parts of a backup say about each other. The schema has looked at each value alone; a file that was changed by hand could
// still pay back more than was borrowed, or name a wallet that it does not hold.

const damaged = () => fail("BACKUP_INVALID", "This file is not a backup of Ledgerling, or it is damaged");
function must(isTrue: unknown): asserts isTrue {
  if (!isTrue) throw damaged();
}

type Line = Backup["transactions"][number];
type Category = Backup["categories"][number];

function byId<Item extends { _id: string }>(items: readonly Item[]) {
  const map = new Map(items.map((item) => [item._id, item]));
  must(map.size === items.length);
  return map;
}

function groupOf(lines: readonly Line[], part: "debt" | "goal") {
  const groups = new Map<string, Line[]>();
  for (const line of lines) {
    const id = line[part]?._id;
    if (id) groups.set(id, [...(groups.get(id) ?? []), line]);
  }
  return groups;
}

// One transaction opens a debt, the others pay it back, together at most what was borrowed
function checkDebts({ debts, transactions }: Backup, categories: Map<string, Category>) {
  const lines = groupOf(transactions, "debt");
  for (const { _id, kind } of debts) {
    const kindOf = (line: Line) => categories.get(line.category._id)!.debtKind;
    const own = lines.get(_id) ?? [];
    const opening = own.filter((line) => kindOf(line) === kind);
    const payments = own.filter((line) => kindOf(line) === PAYMENT_KIND_OF[kind]);
    must(opening.length === 1 && opening.length + payments.length === own.length);
    must(payments.reduce((sum, { amount }) => sum + amount, 0) <= opening[0]!.amount);
  }
}

// Money that was set aside from a wallet stands in the goal and, under the same id, in the expenses
function checkGoals({ goals, transactions }: Backup, wallets: Map<string, unknown>) {
  const lines = groupOf(transactions, "goal");
  for (const { _id, contributions } of goals) {
    byId(contributions);
    const own = byId(lines.get(_id) ?? []);
    const fromWallets = contributions.filter(({ walletId }) => walletId);
    must(own.size === fromWallets.length);
    must(fromWallets.every(({ _id: id, amount, walletId }) => own.get(id)?.amount === amount && wallets.has(walletId!)));
    must(contributions.reduce((sum, { amount }) => sum + amount, 0) >= 0);
  }
}

export function checkBackup(file: Backup) {
  const categories = byId(file.categories);
  const wallets = byId(file.wallets);
  const debts = byId(file.debts);
  const goals = byId(file.goals);
  for (const list of [file.transactions, file.transfers, file.budgets, file.recurringRules, file.templates]) byId<{ _id: string }>(list);
  must(file.categories.every(({ type, debtKind }) => (type === "debt") === Boolean(debtKind)));

  for (const { category, wallet, debt, goal, amount } of file.transactions) {
    const type = categories.get(category._id)?.type;
    must(type && (!wallet || wallets.has(wallet._id)));
    must(type === "debt" ? debt && debts.has(debt._id) : !debt);
    must(type === "saving" ? goal && goals.has(goal._id) : !goal && amount > 0);
  }
  must(file.transfers.every(({ from, to }) => from._id !== to._id && wallets.has(from._id) && wallets.has(to._id)));
  must(file.budgets.every(({ category }) => categories.get(category._id)?.type === "expense"));
  const usual = (id: string) => ["income", "expense"].includes(categories.get(id)?.type ?? "");
  must(file.recurringRules.every(({ category, wallet }) => usual(category._id) && (!wallet || wallets.has(wallet._id))));
  must(file.templates.every(({ category }) => usual(category._id)));
  checkDebts(file, categories);
  checkGoals(file, wallets);
}
