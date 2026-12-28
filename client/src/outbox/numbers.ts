import type { Budget, Daily, Summary, Transaction, Wallet } from '../api/types.ts';
import { moneyDirection } from '../utils/moneyDirection.ts';
import { toDateInput } from '../utils/vnDate.ts';

// What the numbers of the API become with changes it does not know yet. They follow the rules of the server
// (server/src/modules/ledger): a debt is neither income nor expense, and another currency than VND is in no total.

// A transaction that is there now (1) or not any more (-1)
export interface Change {
  row: Transaction;
  times: 1 | -1;
}

const VND = 'VND';
// A savings line moves money between two sums of the same wallet, and only the API knows both
const counts = ({ row }: Change) => (row.currency || VND) === VND && !row.goal;
const amountOf = (change: Change) => (counts(change) ? change.row.amount * change.times : 0);
const dayOf = ({ row }: Change) => toDateInput(row.date);
const monthOf = (change: Change) => dayOf(change).slice(0, 7);
const forWallet = (change: Change) => (moneyDirection(change.row) === 'in' ? 1 : -1) * amountOf(change);
const sum = (changes: Change[], of: (change: Change) => number) => changes.reduce((total, change) => total + of(change), 0);
const ofType = (changes: Change[], type: Transaction['type']) => changes.filter(({ row }) => row.type === type);

export function walletsWith(wallets: Wallet[], changes: Change[]) {
  return wallets.map((wallet) => {
    // A transaction without a wallet is in the default one
    const own = changes.filter(({ row }) => (row.wallet ? row.wallet._id === wallet._id : wallet.isDefault));
    if (own.length === 0) return wallet;
    const moved = sum(own, forWallet);
    const debts = ofType(own, 'debt');
    return {
      ...wallet,
      income: wallet.income + sum(ofType(own, 'income'), amountOf),
      expense: wallet.expense + sum(ofType(own, 'expense'), amountOf),
      debtIn: wallet.debtIn + sum(debts.filter(({ row }) => moneyDirection(row) === 'in'), amountOf),
      debtOut: wallet.debtOut + sum(debts.filter(({ row }) => moneyDirection(row) === 'out'), amountOf),
      balance: wallet.balance + moved,
      available: wallet.available + moved,
    };
  });
}

type CategoryTotal = Summary['expenseByCategory'][number];

function categoriesWith(categories: CategoryTotal[], expenses: Change[]) {
  const totals = new Map(categories.map((category) => [category.categoryId, category]));
  for (const change of expenses) {
    const { _id, name, color, icon } = change.row.category;
    const before = totals.get(_id) ?? { categoryId: _id, name, color, icon, type: 'expense' as const, total: 0, previousTotal: 0 };
    totals.set(_id, { ...before, total: before.total + amountOf(change) });
  }
  return [...totals.values()].filter(({ total }) => total !== 0).sort((a, b) => b.total - a.total);
}

export function summaryWith(summary: Summary, changes: Change[]): Summary {
  const inMonth = changes.filter((change) => monthOf(change) === summary.month);
  const expenses = ofType(inMonth, 'expense');
  const income = sum(ofType(inMonth, 'income'), amountOf);
  const expense = sum(expenses, amountOf);
  const moved = sum(changes, forWallet);
  const { accounts } = summary;
  return {
    ...summary,
    totalIncome: summary.totalIncome + income,
    totalExpense: summary.totalExpense + expense,
    actualExpense: summary.actualExpense + expense,
    balance: summary.balance + income - expense,
    expenseByCategory: categoriesWith(summary.expenseByCategory, expenses),
    byMonth: summary.byMonth.map((month) => {
      const own = changes.filter((change) => monthOf(change) === month.month);
      return { ...month, income: month.income + sum(ofType(own, 'income'), amountOf), expense: month.expense + sum(ofType(own, 'expense'), amountOf) };
    }),
    accounts: { ...accounts, balance: accounts.balance + moved, available: accounts.available + moved },
    hasTransactions: summary.hasTransactions || changes.some(({ times }) => times === 1),
  };
}

export function dailyWith(daily: Daily, changes: Change[]): Daily {
  const expenses = ofType(changes, 'expense');
  return {
    ...daily,
    days: daily.days.map((day) => ({ ...day, actual: day.actual + sum(expenses.filter((change) => dayOf(change) === day.date), amountOf) })),
  };
}

const WARNING_PERCENT = 80;
function statusOf(percent: number) {
  if (percent > 100) return 'over' as const;
  return percent >= WARNING_PERCENT ? ('warning' as const) : ('ok' as const);
}

export function budgetsWith(budgets: Budget[], changes: Change[]) {
  return budgets.map((budget) => {
    const own = ofType(changes, 'expense').filter((change) => change.row.category._id === budget.category._id && monthOf(change) === budget.month);
    if (own.length === 0) return budget;
    const spent = budget.spent + sum(own, amountOf);
    const percent = (spent / budget.amount) * 100;
    return { ...budget, spent, remaining: budget.amount - spent, percent: Math.round(percent * 10) / 10, status: statusOf(percent) };
  });
}
