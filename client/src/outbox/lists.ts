import type { TransactionFilters } from '../api/transactions.ts';
import type { MetaOf, Transaction } from '../api/types.ts';
import { moneyDirection } from '../utils/moneyDirection.ts';
import { isSavingLine } from '../utils/transactionKinds.ts';
import { toDateInput } from '../utils/vnDate.ts';
import { isUnknown, type Row } from './entry.ts';
import type { Change } from './numbers.ts';

// A list of transactions of the API with the changes it does not know yet

export interface List {
  items: Transaction[];
  meta?: Partial<MetaOf<'GET /transactions'>>;
}
const PAGE_SIZE = 20; // of the API, for a list that names no limit

// Only the API knows the place of a transaction in a search, in another order or on a later page
const knowsPlace = ({ q, page = 1, after, sort = '-date' }: TransactionFilters) => !q && !after && Number(page) === 1 && sort === '-date';

// Like type, but what was set aside for a goal is no expense (the "kind" of GET /transactions)
const kindOf = (transaction: Transaction) => (isSavingLine(transaction) ? 'saving' : transaction.type);

function fits({ month, from, to, type, kind, categoryId, walletId, tag }: TransactionFilters, transaction: Transaction) {
  const { date, category, wallet, tags } = transaction;
  const day = toDateInput(date);
  return (
    (!month || day.startsWith(String(month))) &&
    (!from || day >= String(from)) &&
    (!to || day <= String(to)) &&
    (!type || type === transaction.type) &&
    (!kind || kind === kindOf(transaction)) &&
    (!categoryId || categoryId === category._id) &&
    (!walletId || walletId === wallet?._id) &&
    (!tag || tags.includes(String(tag)))
  );
}

// The order of the API: the newest first, and of the same moment the one that was added last
function comesBefore(a: Transaction, b: Transaction) {
  const time = Date.parse(a.date) - Date.parse(b.date);
  return time > 0 || (time === 0 && (isUnknown(a._id) || a._id > b._id));
}

function insert(items: Transaction[], transaction: Transaction, limit: number) {
  const found = items.findIndex((other) => comesBefore(transaction, other));
  const place = found < 0 ? items.length : found;
  return [...items.slice(0, place), transaction, ...items.slice(place)].slice(0, limit);
}

// The rows after one change: before is what the API has, after what was made of it here
export function rowsWith(items: Transaction[], filters: TransactionFilters, before: Row | undefined, after: Row | undefined) {
  const id = (after ?? before)!._id;
  const others = items.filter(({ _id }) => _id !== id);
  const wasThere = others.length < items.length;
  if (!after) return wasThere ? others : items;
  if (knowsPlace(filters)) return fits(filters, after) ? insert(others, after, Number(filters.limit ?? PAGE_SIZE)) : others;
  return wasThere ? items.map((item) => (item._id === id ? after : item)) : items;
}

const movedBy = ({ row, times }: Change) => {
  if ((row.currency || 'VND') !== 'VND') return 0;
  return Math.abs(row.amount) * times * (moneyDirection(row) === 'in' ? 1 : -1);
};

// What stands around the rows: how many there are, the totals of the month and of each day
export function metaWith({ meta, items }: List, filters: TransactionFilters, changes: Change[]): List['meta'] {
  if (!meta) return meta;
  const isWhole = meta.total !== undefined && meta.total <= items.length;
  const counted = filters.q ? [] : changes.filter(({ row }) => fits(filters, row));
  const { totals, days, total } = meta;
  // The totals are those of the whole month, whatever the filters are
  const inMonth = totals ? changes.filter(({ row }) => toDateInput(row.date).startsWith(totals.month) && (row.currency || 'VND') === 'VND') : [];
  const sumOf = (type: string) => inMonth.reduce((sum, { row, times }) => sum + (row.type === type ? row.amount * times : 0), 0);
  const [income, expense] = [sumOf('income'), sumOf('expense')];
  return {
    ...meta,
    ...(total !== undefined && { total: total + counted.reduce((sum, { times }) => sum + times, 0) }),
    ...(totals && {
      totals: {
        ...totals,
        totalIncome: totals.totalIncome + income,
        totalExpense: totals.totalExpense + expense,
        actualExpense: totals.actualExpense + expense,
        balance: totals.balance + income - expense,
      },
    }),
    ...(days && { days: daysWith(days, counted, isWhole) }),
  };
}

type DaySums = MetaOf<'GET /transactions'>['days'] & {};

// isWhole: every row is on this page. Otherwise a day that is not named can have more rows on the next one, and only the API knows them.
function daysWith(days: DaySums, changes: Change[], isWhole: boolean): DaySums {
  const sums = new Map(days.map((sum) => [sum.day, sum]));
  for (const change of changes) {
    const day = toDateInput(change.row.date);
    const { net, spent } = sums.get(day) ?? { net: 0, spent: 0 };
    const moved = movedBy(change);
    if (isWhole || sums.has(day)) sums.set(day, { day, net: net + moved, spent: change.row.type === 'expense' ? spent - moved : spent });
  }
  return [...sums.values()].sort((a, b) => b.day.localeCompare(a.day));
}
