import type { BodyOf, Transaction } from '../api/types.ts';

// A change of a transaction that was made on this device and that the API has not confirmed. It is written down before it is sent, so
// it is not lost without a network, while the server sleeps or when the app is closed.

// How the lists show it: see rowOf in overlay.ts
export type Row = Transaction & { waiting?: boolean; saving?: boolean };
type NewBody = Omit<BodyOf<'POST /transactions'>, 'clientId'>;
type Changes = Omit<BodyOf<'PATCH /transactions/{id}'>, 'version'>;

// held: a deletion that can still be undone. waiting: it is sent as soon as the API answers. sent: the API has it, and it counts
// until every number on this device is newer than that. refused, conflict: the person has to decide (ProblemsDialog.tsx).
type State = 'held' | 'waiting' | 'sending' | 'sent' | 'refused' | 'conflict';

interface Base {
  id: string;
  owner: string; // whose it is: it is never shown to, or sent for, somebody else
  transactionId: string;
  state: State;
  at: number;
  tried?: boolean; // it was sent once and no answer came: the API may have it
  late?: boolean; // no form waits for it any more: the row says that it is only on this device, and it can be changed again
  was?: string; // the transactionId of a new one before the API gave it one
  due?: number; // held: until when
  sentAt?: number;
  problem?: { code?: string; message?: string; params?: Record<string, string | number> };
  theirs?: Transaction | null; // conflict: what the API has, or null when it was deleted
}
export interface Create extends Base {
  kind: 'create';
  before?: undefined;
  after: Row;
  body: NewBody;
}
export interface Update extends Base {
  kind: 'update';
  before: Row;
  after: Row;
  body: Changes;
  version?: number;
}
export interface Delete extends Base {
  kind: 'delete';
  before: Row;
  after?: undefined;
}
export type Entry = Create | Update | Delete;

type Fields<Kind extends Entry> = Omit<Kind, keyof Base> & Partial<Pick<Base, 'state' | 'due' | 'transactionId'>>;

const NEW = 'new-';
// The id of a transaction until the API gives it one. The rest of it is its clientId, by which the API knows it when it comes twice.
export const isUnknown = (transactionId: string) => transactionId.startsWith(NEW);
export const clientIdOf = (transactionId: string) => transactionId.slice(NEW.length);
export const newTransactionId = () => `${NEW}${crypto.randomUUID()}`;

export function makeEntry(owner: string, fields: Fields<Create> | Fields<Update> | Fields<Delete>): Entry {
  const { _id } = (fields.after ?? fields.before)!;
  return { id: crypto.randomUUID(), owner, transactionId: _id, state: 'waiting', at: Date.now(), ...fields } as Entry;
}
