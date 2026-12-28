import type { Transaction } from '../api/types.ts';
import type { Entry } from './entry.ts';

// What happens to the list of waiting changes, without the device and without the API: every function takes the list and returns a
// new one. The order is the order in which the changes were made.

// The API may already have an entry that was tried, so nothing is put into it any more
const isUntouched = ({ state, tried }: Entry) => state === 'waiting' && !tried;

// Two changes of one transaction that the API has heard nothing of are one. Null: they cancel each other out.
function inOne(first: Entry, second: Entry): Entry | null {
  if (first.kind === 'delete') return second;
  if (second.kind === 'delete') {
    return first.kind === 'create' ? null : { ...second, id: first.id, before: first.before };
  }
  // A create never comes after another entry of the same transaction
  const { after, body } = second as Extract<Entry, { kind: 'update' }>;
  return { ...first, after, body: { ...first.body, ...body } } as Entry;
}

// Fewer requests, and none at all for something that was added and deleted again without a network
export function tidied(entries: Entry[]) {
  const tidy: (Entry | null)[] = [];
  for (const entry of entries) {
    const place = tidy.findLastIndex((other) => other?.transactionId === entry.transactionId);
    const before = tidy[place];
    if (before && isUntouched(before) && isUntouched(entry)) tidy[place] = inOne(before, entry);
    else tidy.push(entry);
  }
  return tidy.filter((entry) => entry !== null);
}

export const changed = (entries: Entry[], id: string, changes: Partial<Entry>) =>
  entries.map((entry) => (entry.id === id ? ({ ...entry, ...changes } as Entry) : entry));

export const without = (entries: Entry[], id: string) => entries.filter((entry) => entry.id !== id);

// The deletions whose time to undo is up
export const released = (entries: Entry[], now: number) =>
  tidied(entries.map((entry) => (entry.state === 'held' && (entry.due ?? 0) <= now ? { ...entry, state: 'waiting' } : entry)));

// The first entry that can go. One of a transaction whose earlier change the API refused has to wait until the person has decided. One of
// a transaction that is being deleted waits for the end of the Undo: then the API may not have to hear of it at all.
export function nextOf(entries: Entry[]) {
  const stuck = new Set(entries.filter(({ state }) => state === 'held').map(({ transactionId }) => transactionId));
  for (const entry of entries) {
    const { state, transactionId } = entry;
    if (state === 'waiting' && !stuck.has(transactionId)) return entry;
    if (state !== 'sent') stuck.add(transactionId);
  }
  return undefined;
}

// A later change starts from the version the API answers with. A new transaction that was sent twice is the exception: the answer has it as
// it is now, perhaps changed by another device since the first time, and the person has only seen their own. That one was version 0.
const versionSeen = ({ kind, tried }: Entry, saved: Transaction) => (kind === 'create' && tried ? 0 : saved.version);

// The API has taken it. saved: how it has it now, null after a deletion. A new transaction has its id from here on.
export function confirmed(entries: Entry[], id: string, saved: Transaction | null, now: number) {
  const taken = entries.find((entry) => entry.id === id);
  // Another person has logged in meanwhile, and these are theirs
  if (!taken) return entries;
  const { transactionId } = taken;
  const real = saved?._id ?? transactionId;
  return entries.map((entry): Entry => {
    if (entry.transactionId !== transactionId) return entry;
    const was = real === transactionId ? entry.was : transactionId;
    if (entry.id === id) {
      const known = { ...entry, transactionId: real, was, state: 'sent', sentAt: now, tried: false } as Entry;
      return saved && known.kind !== 'delete' ? { ...known, after: saved } : known;
    }
    if (!saved || entry.state === 'sent') return entry;
    const later = { ...entry, transactionId: real, was, before: { ...entry.before, _id: real } } as Entry;
    if (later.kind !== 'update') return later;
    return { ...later, after: { ...later.after, _id: real }, version: versionSeen(taken, saved) };
  });
}

// The person has seen what somebody else, or their other device, made of it, and wants their own change all the same. What was deleted
// there is added again.
export const onTopOfTheirs = (entries: Entry[], id: string, newId: string) =>
  entries.map((entry): Entry => {
    // Two presses in a row, or another tab that was faster
    if (entry.id !== id || entry.state !== 'conflict' || !entry.before) return entry;
    const { theirs, problem: _problem, ...rest } = entry;
    if (theirs) return { ...rest, before: theirs, version: theirs.version, state: 'waiting', tried: false } as Entry;
    if (rest.kind !== 'update') return entry;
    const { category, wallet, debt: _debt, ...after } = rest.after;
    const { amount, note, tags, date } = after;
    const body = { categoryId: category._id, walletId: wallet._id, amount, note, tags, date };
    const row = { ...rest.after, _id: newId };
    return { ...rest, kind: 'create', transactionId: newId, before: undefined, after: row, body, state: 'waiting', tried: false } as Entry;
  });

// The person takes what the API has: this change goes, and those that were made on top of it
export function withoutLater(entries: Entry[], id: string) {
  const place = entries.findIndex((entry) => entry.id === id);
  const transactionId = entries[place]?.transactionId;
  return entries.filter((entry, index) => index < place || entry.transactionId !== transactionId);
}

// What was on its way when its tab was closed waits again. It may have arrived.
export const abandoned = (entries: Entry[]) =>
  entries.map((entry): Entry => (entry.state === 'sending' ? { ...entry, state: 'waiting', tried: true, late: true } : entry));

// What a page left behind when it was closed too early (leftBehind.ts). The device may have got it all the same.
export const withLeft = (entries: Entry[], left: Entry[]) => [...entries, ...left.filter(({ id }) => !entries.some((entry) => entry.id === id))];

// The list as it is read from the device at the start
export const reopened = (entries: Entry[]) => abandoned(entries).map((entry): Entry => ({ ...entry, late: true }));

// Whether the API already has what this change wants: it was sent before, and only the answer was lost
export function isDone(entry: Entry, theirs: Transaction | null | undefined) {
  if (entry.kind === 'delete') return !theirs;
  if (!theirs || entry.kind !== 'update') return false;
  const has: Record<string, unknown> = { ...theirs, categoryId: theirs.category._id, walletId: theirs.wallet._id, date: Date.parse(theirs.date) };
  return Object.entries(entry.body).every(([name, value]) => {
    const wanted = name === 'date' ? Date.parse(String(value)) : value;
    return JSON.stringify(has[name]) === JSON.stringify(wanted);
  });
}

const OPEN: Entry['state'][] = ['waiting', 'sending'];
// Those a form or a message still waits for are not worth a word yet
export const countWaiting = (entries: Entry[]) => entries.filter(({ state, late }) => OPEN.includes(state) && (late || !navigator.onLine)).length;
export const needDecision = (entries: Entry[]) => entries.filter(({ state }) => state === 'refused' || state === 'conflict');

// Everything the API does not have yet, for the question before a log out
export const isUnsent = ({ state }: Entry) => state !== 'sent';

