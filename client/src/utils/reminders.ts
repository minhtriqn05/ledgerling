import type { User } from '../api/types.ts';

// The one line that the Dashboard says about the account itself: there is no recovery code yet, or the last backup is a month old.
// What was closed is remembered on this device, by account, and comes back later.
const KEY = 'ledgerling.reminders';
const DAY = 24 * 60 * 60 * 1000;
const MONTH = 30 * DAY;
const QUIET = { code: 7 * DAY, backup: MONTH };

export type Reminder = keyof typeof QUIET;
type Closed = Record<string, Partial<Record<Reminder, number>>>;

function readClosed(): Closed {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? '') as Closed | null) ?? {};
  } catch {
    return {}; // nothing yet, or something else was written there
  }
}

export function closeReminder(userId: string, reminder: Reminder, now = Date.now()) {
  const closed = readClosed();
  localStorage.setItem(KEY, JSON.stringify({ ...closed, [userId]: { ...closed[userId], [reminder]: now } }));
}

// The code goes first: without it a forgotten password closes the book for good
export function reminderFor(user: User, now = Date.now()): Reminder | null {
  if (user.isDemo) return null;
  const since = (moment: string | number | undefined) => now - new Date(moment ?? 0).getTime();
  const closed = readClosed()[user._id] ?? {};
  const due = {
    code: !user.hasRecoveryCode,
    backup: since(user.createdAt) > MONTH && since(user.lastBackupAt) > MONTH,
  };
  return (['code', 'backup'] as const).find((name) => due[name] && since(closed[name]) > QUIET[name]) ?? null;
}
