import type { TransactionFilters } from '../api/transactions.ts';
import type { Transaction } from '../api/types.ts';
import { rowsWith, type List } from '../outbox/lists.ts';
import { keep, nowCalled, patch, takeFromPages, temporaryId, type Shown } from './patch.ts';

// A debt payment, or a debt transaction that is edited, in the kept lists before the API has answered. It does not wait on the device
// like the others (outbox/actions.ts): what is left of the debt can have changed on another device, and only the API knows it.
// Only the rows change here. Every total comes from the API, which is asked again as soon as it is saved.

const LISTS = ['transactions'];
const has = (list: List, id: string) => list.items.some((item) => item._id === id);
const replaced = (list: List, id: string, transaction: Transaction) => list.items.map((item) => (item._id === id ? transaction : item));

// { show, send }, like savedIn in patch.ts. row: the transaction as the lists show it, with an _id when it is an edit.
export function savedPayment({ _id = temporaryId(), ...rest }: Partial<Transaction>, request: () => Promise<Transaction>) {
  const row = { _id, ...rest, saving: true } as Shown<Transaction>;

  function withRow(list: List, filters: TransactionFilters) {
    const items = rowsWith(list.items, filters, undefined, row);
    return items === list.items ? list : { ...list, items };
  }

  return {
    show: () => patch<List>(LISTS, (list, [, filters]) => withRow(list, filters as TransactionFilters)),
    async send() {
      const saved = await request();
      nowCalled(_id, saved._id);
      keep<List>(LISTS, (list) => (has(list, _id) ? { ...list, items: replaced(list, _id, saved) } : list));
      return saved;
    },
  };
}

export const takeTransactions = (ids: string[]) => takeFromPages(LISTS, ...ids);
