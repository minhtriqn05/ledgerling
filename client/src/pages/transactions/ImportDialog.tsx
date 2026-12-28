import { useTranslation } from 'react-i18next';
import { translateApiError } from '../../api/client.ts';
import type { AnswerOf } from '../../api/types.ts';
import { MAX_IMPORT_ROWS } from '../../utils/csvImport.ts';
import Alert from '../../components/Alert/Alert.tsx';
import Button from '../../components/Button/Button.tsx';
import DialogActions from '../../components/Dialog/DialogActions.tsx';
import FileDropZone, { ChosenFile, FILE_HINT, useFileDrop } from '../../components/FileDropZone/FileDropZone.tsx';
import DefaultWalletHint from '../../components/Form/DefaultWalletHint.tsx';
import Hint from '../../components/Form/Hint.tsx';
import WaitForCategories from '../../components/Form/WaitForCategories.tsx';
import Modal from '../../components/Modal/Modal.tsx';
import ModalBody from '../../components/Modal/ModalBody.tsx';
import type { CategoriesAnswer } from '../recurring/useRules.ts';
import ImportPreview from './ImportPreview.tsx';
import { useCsvImport } from './useCsvImport.ts';
import styles from './ImportDialog.module.css';

// The last step: how many rows were imported, and why the others were not.
function ImportResult({ result, onClose }: { result: AnswerOf<'POST /transactions/import'>; onClose: () => void }) {
  const { t } = useTranslation();

  return (
    <>
      <ModalBody>
        <p className={styles.summary} role="status">
          {t('import.imported', { count: result.imported })}
          {result.failed > 0 && ` ${t('import.failed', { count: result.failed })}`}
        </p>
        {result.errors.length > 0 && (
          <ul className={styles.errorList} aria-label={t('import.failedRows')}>
            {result.errors.map((error) => (
              <li key={error.row}>
                <strong>{t('import.rowNumber', { row: error.row })}</strong> {translateApiError(error)}
              </li>
            ))}
          </ul>
        )}
      </ModalBody>
      <DialogActions>
        <Button onClick={onClose}>{t('common.done')}</Button>
      </DialogActions>
    </>
  );
}

// The first two steps: choose a file, then see its rows. csv: what useCsvImport gives.
function ImportForm({ csv }: { csv: ReturnType<typeof useCsvImport> }) {
  const { t } = useTranslation();
  const { file, rows, problems, fileError, importing, importError, readFile, importRows } = csv;
  const badCount = problems.filter(Boolean).length;
  const validCount = problems.length - badCount;
  const found = rows ? `${t('import.found', { count: rows.length })} ${badCount > 0 ? t('import.skipped', { count: badCount }) : ''}`.trim() : '';

  const input = { accept: '.csv,text/csv', disabled: importing, onFile: readFile };
  const { area, ...drag } = useFileDrop(input);

  return (
    <div className={styles.form} {...area}>
      <ModalBody>
        {file && rows ? (
          <ChosenFile name={file.name} text={found} {...input} />
        ) : (
          <FileDropZone title={t('import.chooseFile')} {...input} {...drag} />
        )}
        {fileError && <Alert>{fileError}</Alert>}
        {rows && <ImportPreview rows={rows} problems={problems} />}
        <div id={FILE_HINT}>
          <Hint>{t('import.hint', { max: MAX_IMPORT_ROWS })}</Hint>
          <DefaultWalletHint />
        </div>
        {importError && <Alert>{importError}</Alert>}
      </ModalBody>
      {rows && (
        <DialogActions>
          <Button needsNetwork onClick={importRows} disabled={validCount === 0 || importing}>
            {importing ? t('import.importing') : t('import.action', { count: validCount })}
          </Button>
        </DialogActions>
      )}
    </div>
  );
}

// "Import CSV" dialog in three steps: choose a file -> preview (rows with a problem are marked) -> result. The pages behind
// show the new transactions by themselves. categories: what useAnswer gives for them (a row can only use one that exists).
export default function ImportDialog({ categories, onClose }: { categories: CategoriesAnswer; onClose: () => void }) {
  const { t } = useTranslation();
  const csv = useCsvImport(categories.data);

  return (
    <Modal title={t('import.title')} onClose={onClose} busy={csv.importing}>
      <WaitForCategories answer={categories}>
        {csv.result ? <ImportResult result={csv.result} onClose={onClose} /> : <ImportForm csv={csv} />}
      </WaitForCategories>
    </Modal>
  );
}
