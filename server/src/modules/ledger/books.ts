import { together } from "../../core/db/change.ts";
import { VND } from "../../core/money/currency.ts";
import { comparedRange, monthDays, monthRange, monthsFrom, shiftMonth } from "../../core/time/month.ts";
import Budget from "../budgets/Budget.ts";
import Category, { type CategoryDoc } from "../categories/Category.ts";
import Debt from "../debts/Debt.ts";
import Goal from "../savings/Goal.ts";
import Transaction from "../transactions/Transaction.ts";
import { ensureDefaultWallet } from "../wallets/defaultWallet.ts";
import Wallet from "../wallets/Wallet.ts";
import { settle, sumsOfDays } from "./ledger.ts";
import LedgerMonth, { type LedgerMonthDoc } from "./LedgerMonth.ts";
import type { MonthTotals, WalletRow } from "./sums.ts";

// Wallets in use first, the default wallet at the top, then oldest first
const WALLET_ORDER = { archived: 1, isDefault: -1, createdAt: 1, _id: 1 } as const;

// The transactions of a debt: its opening comes before its payments
export const OLDEST_FIRST = { date: 1, createdAt: 1, _id: 1 } as const;

const NOTHING: MonthTotals = { income: 0, expense: 0, saving: 0 };

// Every user has a default wallet; an account from before wallets existed gets it here
async function loadWallets(userId: string) {
  const find = () => Wallet.find({ userId }).sort(WALLET_ORDER);
  const wallets = await find();
  if (wallets.some((wallet) => wallet.isDefault)) return wallets;
  await ensureDefaultWallet(userId);
  return find();
}

// A category in a month and in the days before that the month is compared with (comparedRange), the biggest total of the
// month first
export interface Spending {
  category: CategoryDoc;
  // Savings taken back can make the total of their category negative
  total: number;
  previousTotal: number;
  // On how many days of the month there was an expense, and the part of it that is not spent again every few days (sums.ts)
  dayCount: number;
  paidOnce: number;
}

type Kept = Pick<LedgerMonthDoc, "month" | "totals" | "categories" | "days" | "tags">;
type Compared = Pick<LedgerMonthDoc, "totals" | "categories">;
type Row = Compared["categories"][number];

function compareMonths(categories: CategoryDoc[], before?: Compared, now?: Compared): Spending[] {
  // A row that only has income is no spending. One that adds up to 0 is: it was spent and taken back.
  const rowsOf = (month?: Compared) =>
    new Map<string, Row>((month?.categories ?? []).filter((row) => row.spentOn > 0).map((row) => [row.categoryId, row]));
  const [old, own] = [rowsOf(before), rowsOf(now)];
  return categories
    .filter(({ id }) => own.has(id) || old.has(id))
    .map((category) => ({
      category,
      total: own.get(category.id)?.expense ?? 0,
      previousTotal: old.get(category.id)?.expense ?? 0,
      dayCount: own.get(category.id)?.spentOn ?? 0,
      paidOnce: own.get(category.id)?.paidOnce ?? 0,
    }))
    .sort((a, b) => b.total - a.total || a.category.name.localeCompare(b.category.name, "en"));
}

// Loads each part by its name the first time it is asked for, and gives the same answer after that
function createOnce() {
  const parts = new Map<string, Promise<unknown>>();
  // Promise.resolve: a Mongoose query is sent each time it is awaited, a promise is not
  return function once<T>(name: string, load: () => PromiseLike<T>): Promise<T> {
    if (!parts.has(name)) parts.set(name, Promise.resolve(load()));
    return parts.get(name) as Promise<T>;
  };
}

// What one user has, each part read from the database once at most. A page needs the wallets, the goals, the debts and the
// month together: the services it asks share one set of books, so none reads again what another one read.
// Every sum comes from the ledger (LedgerMonth.ts). For reading only: after a write, open new books.
export function openBooks(userId: string) {
  const once = createOnce();

  // Every month there is, without its days and categories: the wallets add up all of them
  const months = (currency: string) =>
    once(`months ${currency}`, async () => {
      await settle();
      return LedgerMonth.find({ userId, currency }).select("month count totals wallets").sort({ month: 1 }).lean();
    });
  // The sums of a month, and those of the days before that it is compared with. The month before is kept as a whole: while
  // this month is running, the sums of its first days are made from the transactions.
  const details = (month: string, currency: string) =>
    once(`details ${month} ${currency}`, async () => {
      await settle();
      const previous = shiftMonth(month, -1);
      const { from, to } = comparedRange(month);
      const isWhole = to.getTime() === monthRange(previous).to.getTime();
      const [found, firstDays] = await together(
        () =>
          LedgerMonth.find({ userId, currency, month: { $in: isWhole ? [previous, month] : [month] } })
            .select("month totals categories days tags")
            .lean<Kept[]>(),
        () => (isWhole ? undefined : sumsOfDays(userId, { $gte: from, $lt: to }, currency))
      );
      const kept = (which: string) => found.find((one) => one.month === which);
      return { before: firstDays ?? kept(previous), now: kept(month) };
    });

  const books = {
    // Every category, the hidden one of the savings lines too
    categories: () => once("categories", () => Category.find({ userId })),
    wallets: () => once("wallets", () => loadWallets(userId)),
    goals: () => once("goals", () => Goal.find({ userId })),
    debts: () => once("debts", () => Debt.find({ userId })),
    // The openings and the payments of every debt, oldest first
    debtTransactions: () => once("debtTransactions", () => Transaction.find({ userId, debtId: { $exists: true } }).sort(OLDEST_FIRST)),
    budgets: (month: string) => once(`budgets ${month}`, () => Budget.find({ userId, month })),

    // What came into and went out of the wallets, month by month. A wallet holds VND. walletId null: from before wallets
    // existed, it counts in the default wallet.
    walletRows: async (): Promise<WalletRow[]> => (await months(VND)).flatMap(({ wallets }) => wallets),

    // Income, expense and savings of `count` months that end with this one, oldest first
    async totals(month: string, currency: string, count: number): Promise<(MonthTotals & { month: string })[]> {
      const found = new Map((await months(currency)).map((one) => [one.month, one.totals]));
      return monthsFrom(shiftMonth(month, 1 - count), count).map((one) => ({ month: one, ...(found.get(one) ?? NOTHING) }));
    },

    // What the month is compared with: income, expense and savings of the same days of the month before
    totalsBefore: async (month: string, currency: string): Promise<MonthTotals> => (await details(month, currency)).before?.totals ?? NOTHING,

    // Every day of the month, the 1st first: { date, total, saving }. total is the whole expense of the day, saving the
    // part of it that was set aside for savings goals.
    async days(month: string, currency: string) {
      const { now } = await details(month, currency);
      const found = new Map(now?.days.map((row) => [row.day, row]));
      return monthDays(month).map((date) => ({ date, total: found.get(date)?.expense ?? 0, saving: found.get(date)?.saving ?? 0 }));
    },

    async spending(month: string, currency: string): Promise<Spending[]> {
      const [{ before, now }, categories] = await together(() => details(month, currency), books.categories);
      return compareMonths(categories, before, now);
    },

    // The expenses of each tag, the biggest first. One with two tags counts in both.
    async tags(month: string, currency: string) {
      const { now } = await details(month, currency);
      return (now?.tags ?? [])
        .map(({ tag, expense, count }) => ({ tag, total: expense, count }))
        .sort((a, b) => b.total - a.total || (a.tag < b.tag ? -1 : 1));
    },

    // False only for an account without a single transaction, of any kind and in any month
    hasTransactions: async () => {
      if ((await months(VND)).some(({ count }) => count > 0)) return true;
      return Boolean(await Transaction.exists({ userId }));
    },
  };
  return books;
}

export type Books = ReturnType<typeof openBooks>;
