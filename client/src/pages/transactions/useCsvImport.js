import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../api/axios.js';
import { importTransactions } from '../../api/transactions.js';
import { parseCsvText, validateImportRow } from '../../utils/csvImport.js';

// A CSV file is a few dozen kB for 500 rows; anything much bigger is not a Ledgerling export.
const MAX_FILE_BYTES = 1024 * 1024;

// The state of ImportDialog. The file is read in the browser (papaparse); only its rows are sent to the API.
// - file: { name, size } of the chosen file. rows: what was read from it, null until a good file is chosen.
// - problems: one message per row ('' = fine). Checked again by the server; this only marks the rows in the preview.
// - result: { imported, failed, errors } from the API.
export function useCsvImport(categories, onImported) {
  const { t } = useTranslation();
  const [file, setFile] = useState(null);
  const [rows, setRows] = useState(null);
  const [fileError, setFileError] = useState('');
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState('');
  const [result, setResult] = useState(null);
  const latest = useRef(null);

  const problems = useMemo(() => (rows ?? []).map((row) => validateImportRow(row, categories)), [rows, categories]);

  async function readFile(chosen) {
    // A piece of text that is dropped is no file: the one that was chosen stays
    if (!chosen) return;
    latest.current = chosen;
    setRows(null);
    setFileError('');
    setImportError('');
    setFile({ name: chosen.name, size: chosen.size });
    if (chosen.size > MAX_FILE_BYTES) {
      setFileError(t('import.tooBig'));
      return;
    }

    try {
      const text = await chosen.text();
      // Another file was chosen while this one was being read
      if (latest.current !== chosen) return;
      const parsed = parseCsvText(text);
      if (parsed.error) setFileError(parsed.error);
      else setRows(parsed.rows);
    } catch {
      setFileError(t('import.unreadable'));
    }
  }

  async function importRows() {
    setImportError('');
    setImporting(true);
    try {
      // Every row is sent (also the marked ones), so the row numbers of the answer match the preview.
      const answer = await importTransactions(rows);
      setResult(answer);
      onImported(answer);
    } catch (err) {
      setImportError(getErrorMessage(err));
    } finally {
      setImporting(false);
    }
  }

  return { file, rows, problems, fileError, importing, importError, result, readFile, importRows };
}
