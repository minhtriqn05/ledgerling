import type { QueryKey } from '@tanstack/react-query';
import type { TransactionFilters } from '../api/transactions.ts';
import type { Budget, Daily, Summary, Wallet } from '../api/types.ts';
import { clientIdOf, type Entry, type Row } from './entry.ts';
import { metaWith, rowsWith, type List } from './lists.ts';
import { budgetsWith, dailyWith, summaryWith, walletsWith, type Change } from './numbers.ts';

// Lays the waiting changes over an answer of the API. The kept answer itself stays as the API gave it, so nothing has to be taken back
// when a change is refused, and a newer answer needs no care. What is not named here (the reports, the hints) only comes from the API.

// A change the API has refused is not true any more
const COUNTED: Entry['state'][] = ['held', 'waiting', 'sending', 'sent'];

// Whether an answer that came at that moment can miss this change
const isMissing = ({ state, sentAt }: Entry, answeredAt: number) => COUNTED.includes(state) && (sentAt === undefined || sentAt > answeredAt);

const changesOf = (entries: Entry[]): Change[] =>
  entries.flatMap(({ before, after }) => [
    ...(before ? [{ row: before, times: -1 as const }] : []),
    ...(after ? [{ row: after, times: 1 as const }] : []),
  ]);

// saving: its form waits for the answer, and the row is locked until then. waiting: it can take long, so the row says that it is only
// on this device, and it can be changed again.
function rowOf(entry: Entry): Row | undefined {
  const { after, state, late } = entry;
  if (!after || state === 'sent') return after;
  return late || !navigator.onLine ? { ...after, waiting: true } : { ...after, saving: true };
}

// The API can have a new transaction before this device hears of it: the answer got lost, or the page was closed meanwhile. In the list
// it then has the id of the API, and here still its own. It is one row all the same, and it is counted once.
function listWith(list: List, filters: TransactionFilters, entries: Entry[]): List {
  const arrived = entries.filter(({ kind, transactionId }) => kind === 'create' && list.items.some(({ clientId }) => clientId === clientIdOf(transactionId)));
  const known = list.items.map((item) => {
    const own = arrived.find(({ transactionId }) => clientIdOf(transactionId) === item.clientId);
    return own ? { ...item, _id: own.transactionId } : item;
  });
  const items = entries.reduce((rows, entry) => rowsWith(rows, filters, entry.before, rowOf(entry)), known);
  return { ...list, items, meta: metaWith(list, filters, changesOf(entries.filter((entry) => !arrived.includes(entry)))) };
}

const SHOWN_WITH: Record<string, (data: never, entries: Entry[], key: QueryKey) => unknown> = {
  transactions: (list: List, entries, [, filters]) => listWith(list, filters as TransactionFilters, entries),
  wallets: (wallets: Wallet[], entries) => walletsWith(wallets, changesOf(entries)),
  summary: (summary: Summary, entries) => summaryWith(summary, changesOf(entries)),
  daily: (daily: Daily, entries) => dailyWith(daily, changesOf(entries)),
  budgets: (budgets: Budget[], entries) => budgetsWith(budgets, changesOf(entries)),
};

export const isShownWith = ([root]: QueryKey) => String(root) in SHOWN_WITH;

// The same object when there is nothing to add
export function withWaiting<Data>(key: QueryKey, data: Data, answeredAt: number, entries: Entry[]): Data {
  const show = SHOWN_WITH[String(key[0])];
  const missing = show ? entries.filter((entry) => isMissing(entry, answeredAt)) : [];
  return missing.length > 0 ? (show!(data as never, missing, key) as Data) : data;
}
