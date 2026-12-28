import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AnswerOf } from '../../api/types.ts';
import { lookInto, restore, type Backup, type ImportMode } from '../../data/backup.ts';
import { useRequest } from '../../hooks/useRequest.ts';

// The server takes 25 MB. A book of 50,000 transactions is about 15.
const MAX_BYTES = 25 * 1024 * 1024;

// What is no JSON at all goes to the server too, which has the words for it
function readJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

interface Found {
  name: string;
  backup: Backup;
  mode: ImportMode;
  preview: AnswerOf<'POST /users/me/import'>;
}

// The state of RestoreDialog. The server says what is wrong with a file and what would come of it, for each of the two ways,
// before anything is saved. found: that answer for the file and the way on screen, null until there is one.
export function useRestore(onRestored: () => void) {
  const { t } = useTranslation();
  const [found, setFound] = useState<Found | null>(null);
  const looking = useRequest();
  const saving = useRequest({ leaves: true });

  async function look(name: string, backup: Backup, mode: ImportMode) {
    setFound({ name, backup, mode, preview: await lookInto(backup, mode) });
  }

  function readFile(file: File | undefined) {
    // A piece of text that is dropped is no file: the one that was chosen stays
    if (!file) return;
    setFound(null);
    if (file.size > MAX_BYTES) {
      looking.setError(t('errors.BACKUP_TOO_BIG'));
      return;
    }
    void looking.run(async () => {
      await look(file.name, readJson(await file.text()) as Backup, 'merge');
    });
  }

  const setMode = (mode: ImportMode) => found && void looking.run(() => look(found.name, found.backup, mode));
  const save = () =>
    found &&
    void saving.run(async () => {
      await restore(found.backup, found.mode);
      onRestored();
    });

  return { found, looking: looking.busy, saving: saving.busy, error: looking.error || saving.error, readFile, setMode, save };
}
