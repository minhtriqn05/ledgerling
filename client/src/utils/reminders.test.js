import { beforeEach, describe, expect, it } from 'vitest';
import { closeReminder, reminderFor } from './reminders.ts';

const NOW = new Date('2026-12-27T10:00:00.000Z').getTime();
const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days) => new Date(NOW - days * DAY).toISOString();
const user = (changes) => ({ _id: 'u1', isDemo: false, hasRecoveryCode: true, createdAt: daysAgo(100), lastBackupAt: daysAgo(5), ...changes });

beforeEach(() => localStorage.clear());

describe('reminderFor', () => {
  it('says nothing while there is a code and a fresh backup, and never in the demo', () => {
    expect(reminderFor(user(), NOW)).toBeNull();
    expect(reminderFor(user({ isDemo: true, hasRecoveryCode: false, lastBackupAt: undefined }), NOW)).toBeNull();
  });

  it('asks for a code first, and for a backup only when there is one', () => {
    expect(reminderFor(user({ hasRecoveryCode: false, lastBackupAt: undefined }), NOW)).toBe('code');
    expect(reminderFor(user({ lastBackupAt: undefined }), NOW)).toBe('backup');
  });

  it('asks for a backup once a month, and not in the first month of an account', () => {
    expect(reminderFor(user({ lastBackupAt: daysAgo(29) }), NOW)).toBeNull();
    expect(reminderFor(user({ lastBackupAt: daysAgo(31) }), NOW)).toBe('backup');
    expect(reminderFor(user({ createdAt: daysAgo(10), lastBackupAt: undefined }), NOW)).toBeNull();
  });

  it('is quiet after it was closed: seven days about the code, a month about the backup', () => {
    const noCode = user({ hasRecoveryCode: false });
    closeReminder('u1', 'code', NOW - 6 * DAY);
    expect(reminderFor(noCode, NOW)).toBeNull();
    closeReminder('u1', 'code', NOW - 8 * DAY);
    expect(reminderFor(noCode, NOW)).toBe('code');

    const noBackup = user({ lastBackupAt: undefined });
    closeReminder('u1', 'backup', NOW - 29 * DAY);
    expect(reminderFor(noBackup, NOW)).toBeNull();
    expect(reminderFor({ ...noBackup, _id: 'u2' }, NOW)).toBe('backup');
  });

  it('does not mind something else in its place on the device', () => {
    localStorage.setItem('ledgerling.reminders', '{oops');
    expect(reminderFor(user({ hasRecoveryCode: false }), NOW)).toBe('code');
    localStorage.setItem('ledgerling.reminders', 'null');
    expect(reminderFor(user({ hasRecoveryCode: false }), NOW)).toBe('code');
  });
});
