import { useSyncExternalStore } from 'react';
import type { RequestError } from '../api/client.ts';
import { deleteTransaction } from '../api/transactions.ts';
import { keep, pageWithout, type Rows } from './patch.ts';

// Deleting a transaction with Undo: it leaves the screen at once, and the API hears of it only when the time is up. This
// lives outside the pages, so Undo still works after the list was left.
// Closing the tab or pressing F5 inside that time deletes it right then: the request outlives the page (api/client.ts).
// A phone ends a page that is swiped away, or that was in the background for long, without a word. So the ids that wait are on
// the device too, each with the moment its time is up, and the next start deletes them.
export const UNDO_MS = 5000;
const KEY = 'ledgerling.deleting.'; // + id
const dueAt = (id: string, time: number) => localStorage.setItem(KEY + id, String(time));

type OnError = (error: unknown) => void;

// The ids whose time is up. Any other one counts down in another tab.
function overdueIds() {
  return Object.keys(localStorage)
    .filter((key) => key.startsWith(KEY) && Number(localStorage.getItem(key)) <= Date.now())
    .map((key) => key.slice(KEY.length));
}

const waiting = new Map<string, { timer: ReturnType<typeof setTimeout>; onError: OnError }>(); // by the id
let deleted = new Set(overdueIds()); // the ids that wait, and those whose request is on its way
const listeners = new Set<() => void>();

function setDeleted(change: (ids: Set<string>) => void) {
  deleted = new Set(deleted);
  change(deleted);
  listeners.forEach((listener) => listener());
}

function stopWaiting(id: string): OnError {
  const { timer, onError } = waiting.get(id)!;
  clearTimeout(timer);
  waiting.delete(id);
  return onError;
}

// It is decided: the API has deleted it, or it is back
function forget(id: string) {
  localStorage.removeItem(KEY + id);
  setDeleted((ids) => ids.delete(id));
}

const statusOf = (error: unknown) => (error as RequestError).response?.status;
const sessionIsOver = (error: unknown) => statusOf(error) === 401;
// Or no answer came, or the server failed
const isUndecided = (error: unknown) => sessionIsOver(error) || (statusOf(error) ?? 500) >= 500;

// After an error that isForLater, the id stays on the device and the next start (or the next session) asks again
async function askApi(id: string, onError: OnError, isForLater: (error: unknown) => boolean) {
  try {
    await deleteTransaction(id);
  } catch (error) {
    if (isForLater(error)) return;
    // 404: it was gone already, deleted on another device or by a request whose answer nobody was there to hear
    if (statusOf(error) !== 404) {
      onError(error);
      forget(id);
      return;
    }
  }
  keep<Rows>(['transactions'], (list) => pageWithout(list, (other) => other === id));
  forget(id);
}

// onError(error) runs when it could not be deleted. The transaction is back on the screen then, to be deleted again.
export function deleteLater(id: string, onError: OnError) {
  if (deleted.has(id)) return;
  waiting.set(id, { timer: setTimeout(() => askApi(id, stopWaiting(id), sessionIsOver), UNDO_MS), onError });
  dueAt(id, Date.now() + UNDO_MS);
  setDeleted((ids) => ids.add(id));
}

export function undoDeletion(id: string) {
  if (!waiting.has(id)) return;
  stopWaiting(id);
  forget(id);
}

// The time is up early, because the page or the session ends
function endWaiting(id: string) {
  dueAt(id, Date.now());
  return stopWaiting(id);
}

// Somebody logs out or closes the page: what still waits is deleted now, while the token is there. They did ask for it.
export const deleteWaiting = () => [...waiting.keys()].forEach((id) => askApi(id, endWaiting(id), isUndecided));
window.addEventListener('pagehide', deleteWaiting);

// The session is over, and the API would refuse: the next one deletes them
export const leaveDeletions = () => [...waiting.keys()].forEach(endWaiting);

// What a page or a session that has ended left to delete
export function finishDeletions(onError: OnError) {
  const left = overdueIds().filter((id) => !waiting.has(id));
  left.forEach((id) => askApi(id, onError, isUndecided));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// A Set of the ids to leave out of every list
export const useDeletedIds = () => useSyncExternalStore(subscribe, () => deleted);
