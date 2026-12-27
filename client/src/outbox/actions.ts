import type { BodyOf, Category, CategorySummary, Transaction, Wallet } from '../api/types.ts';
import { seenVersion } from '../api/versions.ts';
import { idNow } from '../data/patch.ts';
import { answersOwner } from '../data/storage.ts';
import { within } from '../utils/within.ts';
import { makeEntry, newTransactionId, type Entry, type Row } from './entry.ts';
import { changeOutbox, waitingEntries } from './outbox.ts';
import { changed, onTopOfTheirs, tidied, without, withoutLater } from './queue.ts';
import { flush, stopWatching, watch } from './sender.ts';

// Adding, changing and deleting a transaction. It is on the screen, in every list and every sum, before anything is sent
// (overlay.ts), and it is on the device a moment later (outbox.ts).

// So long a form waits for the API. After that the change is safe on the device, and the person can go on.
const PATIENCE_MS = 2500;
export const UNDO_MS = 5000;

type New = Omit<BodyOf<'POST /transactions'>, 'clientId'>;
type Changes = Omit<BodyOf<'PATCH /transactions/{id}'>, 'version'>;
type Lasting<Saved> = { show: () => () => void; send: () => Promise<Saved> };

const add = (entry: Entry) => changeOutbox((entries) => tidied([...entries, entry]));
const drop = (id: string) => changeOutbox((entries) => without(entries, id));

// For save(send, show) of hooks/useSave.ts. The answer of send() has `waiting` when the API has not said anything yet.
// A request that is refused while the form still waits comes back to the form, and nothing stays behind.
function lasting(entry: Entry): Lasting<Row> {
  return {
    show() {
      void add(entry);
      return () => void drop(entry.id);
    },
    async send() {
      const answer = watch(entry.id);
      void flush();
      const saved = await within(navigator.onLine ? PATIENCE_MS : 0, answer);
      if (saved) return saved;
      stopWatching(entry.id);
      void changeOutbox((entries) => changed(entries, entry.id, { late: true }));
      return { ...entry.after!, waiting: true };
    },
  };
}

type Shown = Pick<Transaction, 'type'> & Partial<Omit<Row, 'category' | 'wallet'>> & { category: CategorySummary; wallet?: Wallet | Transaction['wallet'] };

// row: the new transaction as the lists show it. body: as the API wants it.
export const added = (row: Shown, body: New) =>
  lasting(
    makeEntry(answersOwner()!, {
      kind: 'create',
      after: { tags: [], note: '', date: new Date().toISOString(), currency: 'VND', ...row, _id: newTransactionId() } as unknown as Row,
      body: { date: new Date().toISOString(), ...body },
    })
  );

// The transaction as the API knows it: a drawer that is open since before the API gave it an id still has the old one
const known = (transaction: Row) => ({ ...transaction, _id: idNow(transaction._id) });

export function edited(transaction: Row, row: Partial<Shown>, body: Changes) {
  const { waiting: _waiting, saving: _saving, ...before } = known(transaction);
  const after = { ...before, ...row, _id: before._id } as Row;
  return lasting(makeEntry(answersOwner()!, { kind: 'update', before, after, body, version: seenVersion(before) }));
}

type Entered = Omit<New, 'categoryId' | 'walletId' | 'debtId'> & { category: CategorySummary & Pick<Category, 'type'>; wallet?: Wallet };
// Quick add and the templates know the category and the wallet themselves
export const addedQuickly = ({ category, wallet, ...rest }: Entered) =>
  added({ type: category.type as Transaction['type'], category, wallet, ...rest }, { categoryId: category._id, walletId: wallet?._id, ...rest });

// Deletes it after the time to undo, and returns what takes it back. onError: the API refused, and it is back in the lists.
export function deleteLater(transaction: Transaction, onError: (error: unknown) => void) {
  const before = known(transaction);
  const isGone = waitingEntries().some(({ kind, transactionId }) => kind === 'delete' && transactionId === before._id);
  if (isGone) return () => {};
  const entry = makeEntry(answersOwner()!, { kind: 'delete', before, state: 'held', due: Date.now() + UNDO_MS });
  watch(entry.id).catch(onError);
  void add(entry);
  setTimeout(() => void flush(), UNDO_MS + 20);
  return () => {
    // Too late when it has been sent already
    if (waitingEntries().some(({ id, state }) => id === entry.id && state === 'held')) void drop(entry.id);
  };
}

// What the person decided about a change the API did not take (ProblemsDialog.tsx)
export function keepMine({ id }: Entry) {
  void changeOutbox((entries) => tidied(onTopOfTheirs(entries, id, newTransactionId())));
  void flush();
}
export function tryAgain({ id }: Entry) {
  void changeOutbox((entries) => changed(entries, id, { state: 'waiting', problem: undefined }));
  void flush();
}
export const takeTheirs = ({ id }: Entry) => void changeOutbox((entries) => withoutLater(entries, id));
