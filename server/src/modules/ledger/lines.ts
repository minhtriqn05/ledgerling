import { vietnamDay } from "../../core/time/month.ts";
import { VND } from "../../core/money/currency.ts";
import { MONEY_IN_KINDS, type DebtKind } from "../debts/debtKinds.ts";

// What an operation does to the money, in one place. A transaction and a transfer become lines, and every sum of the app
// (wallets, dashboard, reports, budgets) is made from lines: nothing else adds up money (sums.ts).

// The sums of a wallet and of a month that a line changes.
// - Money set aside for a savings goal counts as an expense of its month, but it is still in its wallet.
// - Debts and transfers move money: they are neither income nor expense.
export const EFFECTS = {
  income: { wallet: "income", month: ["income"] },
  expense: { wallet: "expense", month: ["expense"] },
  saving: { wallet: null, month: ["expense", "saving"] },
  debtIn: { wallet: "debtIn", month: [] },
  debtOut: { wallet: "debtOut", month: [] },
  transferIn: { wallet: "transfersIn", month: [] },
  transferOut: { wallet: "transfersOut", month: [] },
} as const;

type LineKind = keyof typeof EFFECTS;
export type WalletSum = NonNullable<(typeof EFFECTS)[LineKind]["wallet"]>;
export type MonthSum = (typeof EFFECTS)[LineKind]["month"][number];

export interface Line {
  kind: LineKind;
  day: string;
  currency: string;
  // null: from before wallets existed. It counts in the default wallet.
  walletId: string | null;
  // A transfer has no category
  categoryId: string | null;
  tags: readonly string[];
  // Made by a recurring rule: the rent, a subscription
  isFromRule: boolean;
  amount: number;
}

// Which way the money of a line goes for somebody who reads a list: what was set aside is gone from what can be spent
const MONEY_IN: readonly LineKind[] = ["income", "debtIn", "transferIn"];
export const movementOf = ({ kind, amount }: Line) => (MONEY_IN.includes(kind) ? amount : -amount);

// Whether a line counts in the expense of its month, like in the totals
export const isExpense = ({ kind }: Line) => (EFFECTS[kind].month as readonly MonthSum[]).includes("expense");

// What the ledger reads of a transaction and of a transfer, as the database holds them
export interface MoneyTransaction {
  type: "income" | "expense" | "debt";
  debtKind?: DebtKind | null;
  goalId?: unknown;
  walletId?: unknown;
  recurringRuleId?: unknown;
  categoryId: unknown;
  amount: number;
  currency?: string;
  date: Date;
  tags?: readonly string[];
}
export interface MoneyTransfer {
  fromWalletId: unknown;
  toWalletId: unknown;
  amount: number;
  date: Date;
}

const idOf = (id: unknown) => (id === undefined || id === null ? null : String(id));

function kindOf({ type, goalId, debtKind }: MoneyTransaction): LineKind {
  if (type === "debt") return MONEY_IN_KINDS.includes(debtKind as DebtKind) ? "debtIn" : "debtOut";
  if (type === "expense" && goalId) return "saving";
  return type;
}

export const linesOfTransaction = (transaction: MoneyTransaction): Line[] => [
  {
    kind: kindOf(transaction),
    day: vietnamDay(transaction.date),
    currency: transaction.currency ?? VND,
    walletId: idOf(transaction.walletId),
    categoryId: idOf(transaction.categoryId),
    tags: transaction.tags ?? [],
    isFromRule: Boolean(transaction.recurringRuleId),
    amount: transaction.amount,
  },
];

export function linesOfTransfer({ fromWalletId, toWalletId, amount, date }: MoneyTransfer): Line[] {
  const line = { day: vietnamDay(date), currency: VND, categoryId: null, tags: [], isFromRule: false, amount };
  return [
    { ...line, kind: "transferOut", walletId: idOf(fromWalletId) },
    { ...line, kind: "transferIn", walletId: idOf(toWalletId) },
  ];
}
