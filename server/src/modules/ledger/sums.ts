import { EFFECTS, type Line, type MonthSum, type WalletSum } from "./lines.ts";

// Adds up the lines of one month in one currency. The result is what LedgerMonth keeps, so a page never has to read the
// transactions themselves to know a total. The rows are sorted by their key: the same lines give the same sums to the
// letter, in whatever order they were read.

export type MonthTotals = Record<MonthSum, number>;
export interface WalletRow extends Record<WalletSum, number> {
  walletId: string | null;
}
export interface MonthSums {
  // How many transactions there are, of any kind. Totals of 0 do not say it: a debt that was paid back adds up to 0.
  count: number;
  totals: MonthTotals;
  wallets: WalletRow[];
  // income and expense of each category; the expense of the savings category can be negative (savings taken back).
  // spentOn: on how many days there was an expense. paidOnce: the part of the expense that is not spent again every few
  // days, which is what recurring rules paid (the rent) and the biggest of the other payments.
  categories: { categoryId: string; income: number; expense: number; spentOn: number; paidOnce: number }[];
  days: ({ day: string } & MonthTotals)[];
  // The expenses of each tag. One with two tags counts in both.
  tags: { tag: string; expense: number; count: number }[];
}

const noMoney = (): MonthTotals => ({ income: 0, expense: 0, saving: 0 });
const noMoves = () => ({ income: 0, expense: 0, debtIn: 0, debtOut: 0, transfersIn: 0, transfersOut: 0 });

// The entry of a key, made the first time it is asked for
function rowsBy<Key extends string | null, Row>(empty: (key: Key) => Row) {
  const rows = new Map<Key, Row>();
  const rowOf = (key: Key) => {
    let row = rows.get(key);
    if (!row) rows.set(key, (row = empty(key)));
    return row;
  };
  const inOrder = () => [...rows].sort(([a], [b]) => (String(a) < String(b) ? -1 : 1)).map(([, row]) => row);
  return { rowOf, all: inOrder };
}

export function sumLines(lines: readonly Line[]): MonthSums {
  const totals = noMoney();
  const wallets = rowsBy((walletId: string | null) => ({ walletId, ...noMoves() }));
  const categories = rowsBy((categoryId: string) => ({ categoryId, income: 0, expense: 0, days: new Set<string>(), byRules: 0, biggest: 0 }));
  const days = rowsBy((day: string) => ({ day, ...noMoney() }));
  const tags = rowsBy((tag: string) => ({ tag, expense: 0, count: 0 }));
  let count = 0;

  for (const { kind, day, walletId, categoryId, tags: own, isFromRule, amount } of lines) {
    const effect = EFFECTS[kind];
    if (effect.wallet) wallets.rowOf(walletId)[effect.wallet] += amount;
    if (categoryId !== null) count += 1;
    if (effect.month.length === 0) continue;

    for (const sum of effect.month) {
      totals[sum] += amount;
      days.rowOf(day)[sum] += amount;
    }
    const isIncome = kind === "income";
    if (categoryId !== null) {
      const row = categories.rowOf(categoryId);
      row[isIncome ? "income" : "expense"] += amount;
      if (!isIncome) {
        row.days.add(day);
        if (isFromRule) row.byRules += amount;
        else row.biggest = Math.max(row.biggest, amount);
      }
    }
    if (isIncome) continue;
    for (const tag of own) {
      const row = tags.rowOf(tag);
      row.expense += amount;
      row.count += 1;
    }
  }
  return {
    count,
    totals,
    wallets: wallets.all(),
    categories: categories.all().map(({ days: spent, byRules, biggest, ...row }) => ({ ...row, spentOn: spent.size, paidOnce: byRules + biggest })),
    days: days.all(),
    tags: tags.all(),
  };
}
