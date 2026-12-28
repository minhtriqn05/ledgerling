import type { BodyOf, User } from '../api/types.ts';
import { exportMyData, importMyData } from '../api/users.ts';
import { downloadFile } from '../utils/downloadFile.ts';
import { toDateInput } from '../utils/vnDate.ts';
import { markAllChanged } from './changes.ts';

// Everything an account owns, as one .json file. The password hash is never in it. Resolves to when it was made.
export async function saveBackup() {
  const data = await exportMyData();
  downloadFile(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `ledgerling-data-${toDateInput(data.exportedAt)}.json`);
  return data.exportedAt;
}
export const withBackup = (user: User, lastBackupAt: string): User => (user.isDemo ? user : { ...user, lastBackupAt });

type Import = BodyOf<'POST /users/me/import'>;
export type Backup = Import['backup'];
export type ImportMode = Import['mode'];

// What would come of it, before anything is saved
export const lookInto = (backup: Backup, mode: ImportMode) => importMyData({ backup, mode, preview: true });

// The whole book may be another one now, so every page asks again
export async function restore(backup: Backup, mode: ImportMode) {
  const result = await importMyData({ backup, mode, preview: false });
  await markAllChanged();
  return result;
}
