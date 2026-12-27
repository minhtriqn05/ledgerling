import { bodyOf, type RequestError } from '../api/client.ts';
import { createTransaction, deleteTransaction, updateTransaction } from '../api/transactions.ts';
import type { Transaction } from '../api/types.ts';
import { answersOwner } from '../data/storage.ts';
import { didAnswer, subscribeToRequests } from '../utils/requestTracker.ts';
import { clientIdOf, type Entry } from './entry.ts';
import { changeOutbox, waitingEntries } from './outbox.ts';
import { abandoned, changed, confirmed, isDone, nextOf, released, without } from './queue.ts';

// Sends the waiting changes, one after the other and in the order in which they were made. A server that sleeps, a lost network and
// an answer that never comes are the same thing: the change stays and goes again. The API knows a new transaction by its clientId and
// an edit by its version, so sending twice never saves twice.

// The free server needs up to a minute to wake up and holds the request meanwhile
const LONGEST_ANSWER_MS = 75 * 1000;
const LONGEST_PAUSE_MS = 30 * 1000;

// Who waits for the answer to an entry: a form that is still open, a message with "Undo"
interface Watcher {
  resolve: (saved: Transaction | null) => void;
  reject: (error: unknown) => void;
}
const watchers = new Map<string, Watcher>();
export const watch = (id: string) => new Promise<Transaction | null>((resolve, reject) => watchers.set(id, { resolve, reject }));
// Nobody waits any more: a refusal is then kept for the person to decide
export const stopWatching = (id: string) => watchers.delete(id);

function takeWatcher(id: string) {
  const watcher = watchers.get(id);
  watchers.delete(id);
  return watcher;
}

// kept: closing the page loses nothing (api/client.ts)
const OPTIONS = { timeout: LONGEST_ANSWER_MS, kept: true };

function request(entry: Entry): Promise<Transaction | null> {
  const { transactionId } = entry;
  if (entry.kind === 'create') return createTransaction({ ...entry.body, clientId: clientIdOf(transactionId) }, OPTIONS);
  if (entry.kind === 'update') return updateTransaction(transactionId, { ...entry.body, version: entry.version }, OPTIONS);
  return deleteTransaction(transactionId, OPTIONS).then(() => null);
}

const statusOf = (error: unknown) => (error as RequestError).response?.status ?? 503;
const isForLater = (status: number) => status >= 500 || status === 401 || status === 408 || status === 429;

// What the API has of the transaction it does not want to change, or undefined when that is not the reason
function theirsIn(error: unknown) {
  const body = bodyOf(error);
  // A category or a wallet that is gone has a code of its own
  if (body?.code === 'TRANSACTION_NOT_FOUND') return null;
  return body?.code === 'VERSION_CONFLICT' ? (body.data as Transaction) : undefined;
}

async function accept(entry: Entry, saved: Transaction | null) {
  await changeOutbox((entries) => confirmed(entries, entry.id, saved, Date.now()));
  takeWatcher(entry.id)?.resolve(saved);
}

async function refuse(entry: Entry, error: unknown, theirs: Transaction | null | undefined) {
  const watcher = takeWatcher(entry.id);
  if (watcher) {
    await changeOutbox((entries) => without(entries, entry.id));
    watcher.reject(error);
    return;
  }
  const { code, message, params } = bodyOf(error) ?? {};
  const state = theirs === undefined ? 'refused' : 'conflict';
  await changeOutbox((entries) => changed(entries, entry.id, { state, theirs, problem: { code, message, params } }));
}

// Returns whether the next one can go
async function sendOne(entry: Entry) {
  const wasOnline = navigator.onLine;
  await changeOutbox((entries) => changed(entries, entry.id, { state: 'sending' }));
  try {
    await accept(entry, await request(entry));
    return true;
  } catch (error) {
    const status = statusOf(error);
    if (isForLater(status)) {
      // Without a network from the beginning it never left. After any other silence nobody knows, also when the network went while
      // the answer was on its way: the API may have it.
      const tried = entry.tried || (status !== 401 && (wasOnline || navigator.onLine));
      await changeOutbox((entries) => changed(entries, entry.id, { state: 'waiting', tried }));
      return false;
    }
    const theirs = theirsIn(error);
    if (theirs !== undefined && isDone(entry, theirs)) await accept(entry, theirs);
    else await refuse(entry, error, theirs);
    return true;
  }
}

// Whoever has the lock (below) knows that nobody else is sending: what still says so belonged to a tab that was closed meanwhile
const readyToGo = (entries: Entry[]) => released(navigator.locks ? abandoned(entries) : entries, Date.now());

async function sendAll() {
  await changeOutbox(readyToGo);
  for (let entry = nextOf(waitingEntries()); entry; entry = nextOf(waitingEntries())) {
    // Logged out, or somebody else has logged in: it waits on the device for its owner
    if (!localStorage.getItem('token') || entry.owner !== answersOwner() || !(await sendOne(entry))) return false;
  }
  return true;
}

// Only one tab sends. Without the lock (an old browser) two tabs may send the same thing, which the API saves once.
const alone = (work: () => Promise<boolean>) =>
  navigator.locks ? navigator.locks.request('ledgerling-outbox', { ifAvailable: true }, (lock) => (lock ? work() : true)) : work();

let running = false;
let again = false; // something was added while the last ones went
let failures = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

// The page goes, and a phone may never open it again: the deletions that could still be undone are sent now, on a request that outlives
// the page. They stay in the list. The next start sends them once more and hears that they are gone. Another tab still shows "Undo" for
// its own deletions, so only those of this one go.
export function sendHeld() {
  const held = waitingEntries().filter(({ id, kind, state }) => kind === 'delete' && state === 'held' && watchers.has(id));
  if (localStorage.getItem('token')) held.forEach((entry) => void request(entry).catch(() => {}));
}

export async function flush(): Promise<void> {
  if (running) {
    again = true;
    return;
  }
  if (!nextOf(readyToGo(waitingEntries()))) return;
  running = true;
  again = false;
  clearTimeout(timer);
  const isDoneWithAll = await alone(sendAll).catch(() => false);
  running = false;
  failures = isDoneWithAll ? 0 : failures + 1;
  if (isDoneWithAll && again) return flush();
  if (!isDoneWithAll) timer = setTimeout(flush, Math.min(LONGEST_PAUSE_MS, 1000 * 2 ** failures));
}

// The moments when another try makes sense: the network is back, somebody looks at the app again, the API has answered something
export function flushWhenPossible() {
  const ending = new AbortController();
  const { signal } = ending;
  window.addEventListener('online', () => void flush(), { signal });
  window.addEventListener('pagehide', sendHeld, { signal });
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void flush(), { signal });
  let answered = didAnswer();
  const stopListening = subscribeToRequests(() => {
    const now = didAnswer();
    if (now && !answered) void flush();
    answered = now;
  });
  void flush();
  return () => {
    ending.abort();
    stopListening();
    clearTimeout(timer);
  };
}
