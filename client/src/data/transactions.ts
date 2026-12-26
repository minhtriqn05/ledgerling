import { createTransaction, type NewTransaction, type TransactionFilters } from '../api/transactions.ts';
import type { Category, CategorySummary, Transaction, Wallet } from '../api/types.ts';
import { toDateInput } from '../utils/vnDate.ts';
import { isNew, keep, nowCalled, patch, takeFromPages, temporaryId, type Shown } from './patch.ts';

// A transaction in the kept lists (transactionsWith and recentOf in queries.ts) before the API has answered. Only the rows
// change here. Every total comes from the API, which is asked again as soon as the transaction is saved.

const LISTS = ['transactions'];
interface List {
  items: Transaction[];
}
const PAGE_SIZE = 20; // of the API, for a list that names no limit

// Only the API knows the place of a transaction in a search, in another order or on a later page
const knowsPlace = ({ q, page = 1, sort = '-date' }: TransactionFilters) => !q && page === 1 && sort === '-date';

function fits({ month, from, to, type, categoryId, walletId, tag }: TransactionFilters, transaction: Transaction) {
  const { date, category, wallet, tags } = transaction;
  const day = toDateInput(date);
  return (
    (!month || day.startsWith(String(month))) &&
    (!from || day >= String(from)) &&
    (!to || day <= String(to)) &&
    (!type || type === transaction.type) &&
    (!categoryId || categoryId === category._id) &&
    (!walletId || walletId === wallet?._id) &&
    (!tag || tags.includes(String(tag)))
  );
}

// The order of the API: the newest first, and of the same moment the one that was added last
function comesBefore(a: Transaction, b: Transaction) {
  const time = Date.parse(a.date) - Date.parse(b.date);
  return time > 0 || (time === 0 && (isNew(a) || a._id > b._id));
}

function insert(items: Transaction[], transaction: Transaction, limit: number) {
  const found = items.findIndex((other) => comesBefore(transaction, other));
  const place = found < 0 ? items.length : found;
  return [...items.slice(0, place), transaction, ...items.slice(place)].slice(0, limit);
}

const has = (list: List, id: string) => list.items.some((item) => item._id === id);
const without = (list: List, id: string) => list.items.filter((item) => item._id !== id);
const replaced = (list: List, id: string, transaction: Transaction) => list.items.map((item) => (item._id === id ? transaction : item));

function showIn(list: List, filters: TransactionFilters, transaction: Transaction) {
  const { _id } = transaction;
  const wasThere = has(list, _id);
  if (knowsPlace(filters) && fits(filters, transaction)) {
    return { ...list, items: insert(without(list, _id), transaction, Number(filters.limit ?? PAGE_SIZE)) };
  }
  if (!wasThere) return list;
  return { ...list, items: knowsPlace(filters) ? without(list, _id) : replaced(list, _id, transaction) };
}

// A transaction that is about to be saved: { show, send }, like savedIn in patch.ts. row: the transaction as the lists show
// it, with an _id when it is an edit.
export function savedTransaction({ _id = temporaryId(), ...rest }: Partial<Transaction>, request: () => Promise<Transaction>) {
  const row = { _id, ...rest, saving: true } as Shown<Transaction>;
  return {
    show: () => patch<List>(LISTS, (list, [, filters]) => showIn(list, filters as TransactionFilters, row)),
    async send() {
      const saved = await request();
      nowCalled(_id, saved._id);
      keep<List>(LISTS, (list) => (has(list, _id) ? { ...list, items: replaced(list, _id, saved) } : list));
      return saved;
    },
  };
}

// Without a wallet the API takes the default one
type Entry = Omit<NewTransaction, 'categoryId' | 'walletId'> & { category: CategorySummary & Pick<Category, 'type'>; wallet?: Wallet };
export const newTransaction = ({ category, wallet, ...rest }: Entry) =>
  savedTransaction({ type: category.type, category, wallet, tags: [], ...rest }, () =>
    createTransaction({ categoryId: category._id, walletId: wallet?._id, ...rest })
  );

export const takeTransactions = (ids: string[]) => takeFromPages(LISTS, ...ids);
