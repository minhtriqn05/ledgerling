import { useTranslation } from 'react-i18next';
import type { AnswerOf } from '../../api/types.ts';
import type { ImportMode } from '../../data/backup.ts';
import { formatDate, formatNumber } from '../../utils/format.ts';
import Alert from '../../components/Alert/Alert.tsx';
import Button from '../../components/Button/Button.tsx';
import Changing from '../../components/Changing/Changing.tsx';
import DialogActions from '../../components/Dialog/DialogActions.tsx';
import Facts, { Fact } from '../../components/Facts/Facts.tsx';
import FileDropZone, { ChosenFile, FILE_HINT, useFileDrop } from '../../components/FileDropZone/FileDropZone.tsx';
import Hint from '../../components/Form/Hint.tsx';
import Modal from '../../components/Modal/Modal.tsx';
import ModalBody from '../../components/Modal/ModalBody.tsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.tsx';
import { useRestore } from './useRestore.ts';

type Counts = AnswerOf<'POST /users/me/import'>['added'];

// Each kind of thing in the file, with the words for it
const NAMES: [keyof Counts, string][] = [
  ['transactions', 'nav.transactions'],
  ['wallets', 'nav.wallets'],
  ['transfers', 'settings.restore.transfers'],
  ['categories', 'nav.categories'],
  ['budgets', 'nav.budgets'],
  ['goals', 'nav.goals'],
  ['debts', 'nav.debts'],
  ['recurringRules', 'nav.recurring'],
  ['templates', 'settings.restore.templates'],
];

// How much of each kind the file holds, and how much of it is new here
function WhatComes({ inFile, added }: { inFile: Counts; added: Counts }) {
  const { t } = useTranslation();
  return (
    <Facts>
      {NAMES.filter(([kind]) => inFile[kind] > 0).map(([kind, name]) => (
        <Fact key={kind} name={t(name)}>
          {t('settings.restore.newOf', { added: formatNumber(added[kind]), total: formatNumber(inFile[kind]) })}
        </Fact>
      ))}
    </Facts>
  );
}

// Brings a backup back: a file is chosen, then what would come of it is shown for either way, and only then something is saved.
export default function RestoreDialog({ onRestored, onClose }: { onRestored: (message: string) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const { found, looking, saving, error, readFile, setMode, save } = useRestore(() => onRestored(t('settings.restore.done')));
  const input = { accept: '.json,application/json', disabled: looking || saving, onFile: readFile };
  const { area, ...drag } = useFileDrop(input);
  const mode = found?.mode ?? 'merge';
  const nothingNew = mode === 'merge' && found && Object.values(found.preview.added).every((count) => count === 0);
  const ways = (['merge', 'replace'] as ImportMode[]).map((value) => ({ value, label: t(`settings.restore.${value}`) }));

  return (
    <Modal title={t('settings.restore.title')} onClose={onClose} busy={saving}>
      <div {...area}>
        <ModalBody>
          {found ? (
            <ChosenFile name={found.name} text={t('settings.restore.madeOn', { date: formatDate(found.preview.exportedAt) })} {...input} />
          ) : (
            <FileDropZone title={t(looking ? 'settings.restore.reading' : 'settings.restore.choose')} {...input} {...drag} />
          )}
          {found && (
            <>
              <SegmentedControl block label={t('settings.restore.way')} options={ways} value={mode} disabled={input.disabled} onChange={setMode} />
              <Changing busy={looking}>
                <WhatComes {...found.preview} />
              </Changing>
            </>
          )}
          <div id={FILE_HINT}>
            <Hint>{t(found ? (nothingNew ? 'settings.restore.nothingNew' : `settings.restore.${mode}Text`) : 'settings.restore.hint')}</Hint>
          </div>
          {error && <Alert>{error}</Alert>}
        </ModalBody>
        {found && (
          <DialogActions>
            <Button needsNetwork variant={mode === 'replace' ? 'danger' : 'primary'} disabled={input.disabled || Boolean(nothingNew)} onClick={save}>
              {t(saving ? 'settings.restore.working' : `settings.restore.${mode}Now`)}
            </Button>
          </DialogActions>
        )}
      </div>
    </Modal>
  );
}
