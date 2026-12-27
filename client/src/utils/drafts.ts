import { answersOwner } from '../data/storage.ts';

// What somebody was typing into a form, kept in this tab only: a page that is reloaded by mistake, or a session that ends in
// the middle of a form, does not cost them the words. It belongs to one account, and is gone with the tab.
const PREFIX = 'ledgerling.draft.';

interface Draft {
  owner: string | null;
  value: unknown;
  // It is on its way to the API. A page that is loaded again before the answer came does not offer it: it was most likely saved, and
  // the same transaction would be entered twice.
  sent?: boolean;
}

export function readDraft<Value>(name: string): Value | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(PREFIX + name) ?? 'null') as Draft | null;
    return draft && !draft.sent && draft.owner === answersOwner() ? (draft.value as Value) : null;
  } catch {
    return null; // blocked storage, or not ours
  }
}

export function keepDraft(name: string, value: unknown) {
  try {
    sessionStorage.setItem(PREFIX + name, JSON.stringify({ owner: answersOwner(), value } satisfies Draft));
  } catch {
    // Without storage the form works as before, it only does not survive a reload
  }
}

// The owner stays: a session that ends has none any more
function writeSent(name: string, sent: boolean) {
  try {
    const draft = JSON.parse(sessionStorage.getItem(PREFIX + name) ?? 'null') as Draft | null;
    if (draft) sessionStorage.setItem(PREFIX + name, JSON.stringify({ ...draft, sent } satisfies Draft));
  } catch {
    // Nothing was kept
  }
}

// The form is being saved, or that did not work after all. A page that is left breaks its requests off, which looks like that too, but
// then the draft must stay "sent": so it is only a draft again when the page is still there a moment later.
const A_MOMENT_MS = 500;
const failures = new Map<string, ReturnType<typeof setTimeout>>();
export function markSent(name: string, sent: boolean) {
  clearTimeout(failures.get(name));
  if (sent) writeSent(name, true);
  else failures.set(name, setTimeout(() => writeSent(name, false), A_MOMENT_MS));
}

// The forms on screen, by their name. One that is still being saved is out of sight but there, and what is in it is not a draft for
// the next one.
const open = new Map<string, number>();
export const isFormOpen = (name: string) => (open.get(name) ?? 0) > 0;
export function formOpened(name: string) {
  open.set(name, (open.get(name) ?? 0) + 1);
  return () => void open.set(name, open.get(name)! - 1);
}

export function dropDraft(name: string) {
  try {
    sessionStorage.removeItem(PREFIX + name);
  } catch {
    // Nothing was kept
  }
}

// Somebody logs out: nobody else finds what was typed here
export function dropDrafts() {
  try {
    const ours = Object.keys(sessionStorage).filter((key) => key.startsWith(PREFIX));
    ours.forEach((key) => sessionStorage.removeItem(key));
  } catch {
    // Nothing was kept
  }
}
