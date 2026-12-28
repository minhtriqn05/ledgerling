import type { Entry } from './entry.ts';

// The database of the device (device.ts) needs a moment to write a change down. A page that is closed within that moment would take the
// change with it, although it was on the screen already. localStorage is written at once: it holds the list until the next start.
const KEY = 'ledgerling.outboxLeft';

export function leaveBehind(owner: string, entries: Entry[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ owner, entries }));
  } catch {
    // The disk is full or not allowed: nothing on this device could keep it
  }
}

export function leftBehind(owner: string): Entry[] {
  const left = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { owner: string; entries: Entry[] } | null;
  return left?.owner === owner ? left.entries : [];
}

export const forgetLeft = () => localStorage.removeItem(KEY);
