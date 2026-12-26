import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { translateApiError } from '../../api/axios.js';
import { MAX_IMPORT_ROWS } from '../../utils/csvImport.js';
import Alert from '../../components/Alert/Alert.jsx';
import Button from '../../components/Button/Button.jsx';
import DialogActions from '../../components/Dialog/DialogActions.jsx';
import Field from '../../components/Form/Field.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import CsvDropZone from './CsvDropZone.jsx';
import ImportPreview from './ImportPreview.jsx';
import { useCsvImport } from './useCsvImport.js';
import styles from './ImportDialog.module.css';

// The last step: how many rows were imported, and why the others were not.
function ImportResult({ result, onClose }) {
  const { t } = useTranslation();

  return (
    <div className={styles.body}>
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
      <DialogActions>
        <Button onClick={onClose}>{t('common.done')}</Button>
      </DialogActions>
    </div>
  );
}

// "Import CSV" dialog in three steps: choose a file -> preview (rows with a problem are marked) -> result.
// categories: the user's categories (a row can only use one that exists).
// onImported(result) is called once the API answered, so the page can reload its list while the result is shown.
export default function ImportDialog({ categories, onImported, onClose }) {
  const { t } = useTranslation();
  const [dragging, setDragging] = useState(false); // a file is being dragged over the drop zone
  const { file, rows, problems, fileError, importing, importError, result, readFile, importRows } = useCsvImport(categories, onImported);
  const badCount = problems.filter(Boolean).length;
  const validCount = problems.length - badCount;

  // Takes a file that is dropped beside the zone too; without this the browser would open it and leave the app
  function handleDrop(event) {
    event.preventDefault();
    setDragging(false);
    if (!importing) readFile(event.dataTransfer.files[0]);
  }

  return (
    <Modal title={t('import.title')} onClose={onClose} busy={importing} wide={!result}>
      {result ? (
        <ImportResult result={result} onClose={onClose} />
      ) : (
        <div className={styles.body} onDragOver={(event) => event.preventDefault()} onDrop={handleDrop}>
          <Field id="import-file" label={t('import.file')}>
            <CsvDropZone
              id="import-file"
              describedBy="import-hint"
              file={file}
              good={Boolean(rows)}
              disabled={importing}
              dragging={dragging}
              onDragging={setDragging}
              onFile={readFile}
            />
            <p id="import-hint" className={styles.hint}>
              {t('import.hint', { max: MAX_IMPORT_ROWS })}
            </p>
          </Field>
          {fileError && <Alert>{fileError}</Alert>}
          {rows && (
            <>
              <p className={styles.summary} role="status">
                {t('import.found', { count: rows.length })}{' '}
                {badCount > 0 ? t('import.skipped', { count: badCount }) : t('import.allFine')}
              </p>
              <ImportPreview rows={rows} problems={problems} />
            </>
          )}
          {importError && <Alert>{importError}</Alert>}
          <DialogActions>
            <Button variant="secondary" onClick={onClose} disabled={importing}>
              {t('common.cancel')}
            </Button>
            <Button needsNetwork onClick={importRows} disabled={validCount === 0 || importing}>
              {importing ? t('import.importing') : t('import.action', { count: validCount })}
            </Button>
          </DialogActions>
        </div>
      )}
    </Modal>
  );
}
