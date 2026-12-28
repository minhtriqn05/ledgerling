import { useSyncExternalStore } from 'react';
import { nowCalled } from '../data/patch.ts';
import { answersOwner, handAnswersTo } from '../data/storage.ts';
import { holdPage } from '../utils/leaving.ts';
import { changeOnDevice } from './device.ts';
import type { Entry } from './entry.ts';
import { forgetLeft, leaveBehind, leftBehind } from './leftBehind.ts';
import { isUnsent, reopened, withLeft } from './queue.ts';

// The waiting changes of the person who is signed in, in memory for the pages and on the device for the next start

const NONE: Entry[] = [];
let entries = NONE;
let writes = 0; // on their way to the device
let hasLeft = false; // the page was closed meanwhile. The browser may still bring it back as it was.
let release: (() => void) | null = null;
const listeners = new Set<() => void>();
// Another tab changed the list. Not every browser has the channel; that tab then sees it at its next start.
const otherTabs = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('ledgerling-outbox');

function show(list: Entry[]) {
  entries = list.length > 0 ? list : NONE;
  // A row keeps its place on screen, and a drawer its transaction, when a new one gets its id, also when another tab has sent it
  list.forEach(({ was, transactionId }) => was && nowCalled(was, transactionId));
  listeners.forEach((listener) => listener());
}

// A browser that keeps nothing asks before the page is closed, as long as something would be lost
function guard(isKept: boolean) {
  const isNeeded = !isKept && entries.some(isUnsent);
  if (isNeeded) release ??= holdPage();
  else {
    release?.();
    release = null;
  }
}

export const waitingEntries = () => entries;

// The page goes, perhaps before the device has everything
function leave() {
  const owner = answersOwner();
  if (!owner || writes === 0) return;
  leaveBehind(owner, entries.filter(isUnsent));
  hasLeft = true;
}

// Shows the change at once and writes it down. The promise is there when it is on the device.
export async function changeOutbox(change: (list: Entry[]) => Entry[]) {
  const owner = answersOwner();
  if (!owner) return;
  show(change(entries));
  writes += 1;
  const kept = await changeOnDevice(owner, change);
  writes -= 1;
  if (kept && writes === 0 && hasLeft) {
    forgetLeft();
    hasLeft = false;
  }
  // With another write on its way, that one brings the newer list
  if (kept && writes === 0 && answersOwner() === owner) show(kept);
  guard(kept !== null);
  otherTabs?.postMessage(owner);
}

// Reads the list of the person who is signed in, at the start of the app and after a login. fresh: no other tab is sending it.
export async function openOutbox(fresh = true) {
  window.addEventListener('pagehide', leave); // a second time changes nothing
  const owner = answersOwner();
  if (!owner) return show(NONE);
  const left = fresh ? leftBehind(owner) : [];
  const kept = await changeOnDevice(owner, fresh ? (list) => reopened(withLeft(list, left)) : undefined);
  if (kept && left.length > 0) forgetLeft();
  if (kept && writes === 0 && answersOwner() === owner) show(kept);
}

// Somebody has logged out: nothing of theirs is on the screen any more. What was not sent stays on the device for their next login,
// what the API has goes with the rest of the copy.
export function closeOutbox() {
  const owner = answersOwner();
  show(NONE);
  if (owner) void changeOnDevice(owner, (list) => list.filter(isUnsent));
}

// The demo that was open before the server was awake has become the real account (context/earlyDemo.ts): what waits goes along
export async function handOverOutbox(owner: string, toTheirs: (entry: Entry) => Entry) {
  const before = answersOwner();
  const moved = entries.map((entry) => ({ ...toTheirs(entry), owner }));
  handAnswersTo(owner);
  show(moved);
  await changeOnDevice(owner, (list) => [...list, ...moved]);
  if (before) await changeOnDevice(before, () => NONE);
}

// They did not want to keep it
export async function emptyOutbox() {
  const owner = answersOwner();
  show(NONE);
  if (owner) await changeOnDevice(owner, () => NONE);
  guard(true);
}

otherTabs?.addEventListener('message', ({ data }) => {
  if (data === answersOwner()) void openOutbox(false);
});

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export const useOutbox = () => useSyncExternalStore(subscribe, waitingEntries, () => NONE);
