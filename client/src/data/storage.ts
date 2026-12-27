import type { Query, QueryCacheNotifyEvent, QueryKey } from '@tanstack/react-query';
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { forgetEtags } from '../api/unchanged.ts';
import { whenIdle } from '../utils/whenIdle.ts';
import { within } from '../utils/within.ts';
import { KEEP_MS, queryClient } from './queryClient.ts';

// The copy of the kept answers on this device, so the app opens with the last numbers before the API answers. It belongs to
// one account: it is deleted when that person logs out, when the session ends and when another account signs in. Every row
// names its owner too, so what could not be deleted is never shown to the next one.

// Raise it when the answers change their shape: a copy made by an older version of the app is then thrown away
const VERSION = 1;
const STORE = 'answers';
// The app waits for the copy before it draws. A browser that is slow to open the database must not keep it waiting.
const LONGEST_WAIT_MS = 500;

interface Copy extends DBSchema {
  answers: { key: string; value: { hash: string; key: QueryKey; data: unknown; at: number; owner: string } };
}
type Database = IDBPDatabase<Copy>;

// Who the copy belongs to
const OWNER_KEY = 'ledgerling.cacheOwner';

// The id of the person who is signed in on this device, in all tabs, or null after a log out. A session that expired keeps
// its owner until the person leaves the "Session expired" dialog.
export const answersOwner = () => localStorage.getItem(OWNER_KEY);

let opened: Promise<Database> | null = null;
function database() {
  opened ??= openDB<Copy>('ledgerling', VERSION, {
    upgrade(db) {
      if (db.objectStoreNames.contains(STORE)) db.deleteObjectStore(STORE);
      db.createObjectStore(STORE, { keyPath: 'hash' });
    },
    // A newer version of the app in another tab waits for this one to let go
    blocking: (_version, _newer, event) => (event.target as IDBDatabase).close(),
  });
  return opened;
}

// Browsers close a connection by themselves (iOS does it to an app in the background): the second try opens a new one
async function withDatabase<Result>(work: (db: Database) => Promise<Result>) {
  try {
    return await work(await database());
  } catch {
    opened = null;
    return work(await database());
  }
}

const waiting = new Set<Query>(); // the queries whose newest answer is not in the copy yet

async function saveWaiting() {
  const queries = [...waiting];
  waiting.clear();
  const owner = answersOwner();
  // Logged out in another tab: that tab deleted the copy, and this one must not write it again
  if (!localStorage.getItem('token') || !owner) return;
  try {
    await withDatabase((db) => {
      const write = db.transaction(STORE, 'readwrite');
      queries.forEach(({ queryHash, queryKey, state }) => {
        void write.store.put({ hash: queryHash, key: queryKey, data: state.data, at: state.dataUpdatedAt, owner });
      });
      return write.done;
    });
  } catch {
    // The disk is full or not allowed: the next start asks the API
  }
}

// What came with the answer about the session (context/AuthContext.tsx)
const OF_THE_SESSION = ['me', 'unread'];

// Any other thing the app itself put there (action.manual) is a change on screen, not an answer yet. An answer that is not
// worth keeping says so (meta.passing).
function isKept(event: QueryCacheNotifyEvent) {
  if (event.type !== 'updated' || event.action.type !== 'success' || event.query.meta?.passing) return false;
  return !event.action.manual || OF_THE_SESSION.includes(String(event.query.queryKey[0]));
}

// Copies every answer as it comes, when the browser has a moment
export function keepAnswers() {
  // Until December 2026 the service worker kept the answers: that copy must not stay on the device
  // Not every browser has it, and none on a page without https
  (window.caches as CacheStorage | undefined)?.delete('ledgerling-api').catch(() => {});
  return queryClient.getQueryCache().subscribe((event) => {
    if (!isKept(event)) return;
    if (waiting.size === 0) whenIdle(saveWaiting);
    waiting.add(event.query);
  });
}

async function readCopy(db: Database) {
  const mine = answersOwner();
  const isGood = ({ at, owner }: Copy['answers']['value']) => owner === mine && Date.now() - at <= KEEP_MS;
  const answers = await db.getAll(STORE);
  answers.filter((answer) => !isGood(answer)).forEach(({ hash }) => void db.delete(STORE, hash));
  return answers.filter(isGood);
}

// Puts the copy back in memory. Every answer in it counts as out of date: it is shown at once and asked for again.
export async function restoreAnswers() {
  if (!localStorage.getItem('token')) return;
  try {
    const answers = await within(LONGEST_WAIT_MS, withDatabase(readCopy));
    answers?.forEach(({ key, data, at }) => queryClient.setQueryData(key, data, { updatedAt: at }));
    void queryClient.invalidateQueries({ refetchType: 'none' });
  } catch {
    // No database (blocked by the browser) or a damaged one: the app starts without the copy
  }
}

// Deletes the copy only: what is on screen stays, behind the "Session expired" dialog
export async function forgetCopy() {
  waiting.clear();
  try {
    await withDatabase((db) => db.clear(STORE));
  } catch {
    // There is no database here. If only the deletion failed: the rows name their owner, and nobody else is shown them.
  }
}

export function forgetAnswers() {
  localStorage.removeItem(OWNER_KEY);
  forgetEtags();
  queryClient.clear();
  return forgetCopy();
}

// The same person under another id (context/earlyDemo.ts)
export const handAnswersTo = (userId: string) => localStorage.setItem(OWNER_KEY, userId);

// The answers that are kept from now on belong to this person. Those of somebody else go first.
export function keepAnswersOf(userId: string) {
  if (answersOwner() !== userId) void forgetAnswers();
  localStorage.setItem(OWNER_KEY, userId);
}
