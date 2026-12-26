// Stands in for the database of the browser (the library idb), which jsdom does not have:
//   vi.mock('idb', () => import('../test/memoryDb.js'));
// It has one store, and only what data/storage.js uses.
const rows = new Map();

// What is in the store right now
export const stored = () => [...rows.values()];
export const store = (row) => rows.set(row.hash, structuredClone(row));

// A connection the browser has closed fails at every use. A new one works.
let connection = 0;
export function closeDb() {
  connection += 1;
}

let broken = false;
// The browser refuses: a private window, a full disk
export function breakDb(value = true) {
  broken = value;
}

export function emptyDb() {
  rows.clear();
  broken = false;
}

const database = {
  transaction: () => ({ store: { put: store }, done: Promise.resolve() }),
  getAll: async () => stored(),
  delete: async (_name, hash) => rows.delete(hash),
  clear: async () => rows.clear(),
};

export async function openDB() {
  // Like the real one, it is opened once and kept: a test that breaks it does so at every use
  const mine = connection;
  return new Proxy(database, {
    get(target, name) {
      if ((broken || mine !== connection) && typeof target[name] === 'function') throw new Error('The database is not available');
      return target[name];
    },
  });
}
