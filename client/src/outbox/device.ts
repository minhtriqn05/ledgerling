import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Entry } from './entry.ts';

// The waiting changes on this device. They have a database of their own, because the copy of the answers (data/storage.ts) is thrown
// away without a thought, and these are the only place where something somebody has written exists.
// All tabs share it. One write transaction reads the list and writes it back, so two tabs never lose a change of each other.

const STORE = 'lists';
interface Outbox extends DBSchema {
  lists: { key: string; value: { owner: string; entries: Entry[] } };
}
let opened: Promise<IDBPDatabase<Outbox>> | null = null;

function database() {
  opened ??= openDB<Outbox>('ledgerling-outbox', 1, {
    upgrade: (db) => void db.createObjectStore(STORE, { keyPath: 'owner' }),
    blocking: (_version, _newer, event) => (event.target as IDBDatabase).close(),
  });
  return opened;
}

const onDevice = async (owner: string, change?: (entries: Entry[]) => Entry[]) => {
  const write = (await database()).transaction(STORE, 'readwrite');
  const before = (await write.store.get(owner))?.entries ?? [];
  const entries = change ? change(before) : before;
  if (entries.length > 0) await write.store.put({ owner, entries });
  else await write.store.delete(owner);
  await write.done;
  return entries;
};

// Returns the list as it is then, or null when this browser keeps nothing (a private window, a full disk)
export async function changeOnDevice(owner: string, change?: (entries: Entry[]) => Entry[]) {
  try {
    return await onDevice(owner, change);
  } catch {
    // Browsers close a connection by themselves (iOS does it to an app in the background): the second try opens a new one
    opened = null;
    return onDevice(owner, change).catch(() => null);
  }
}
