import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { importTransactions } from '../../api/transactions.ts';
import type { AnswerOf, BodyOf, Category } from '../../api/types.ts';
import { useRequest } from '../../hooks/useRequest.ts';
import { parseCsvText, validateImportRow, type ImportRow } from '../../utils/csvImport.ts';

// A CSV file is a few dozen kB for 500 rows; anything much bigger is not a Ledgerling export.
const MAX_FILE_BYTES = 1024 * 1024;

// The state of ImportDialog. The file is read in the browser (papaparse); only its rows are sent to the API.
// - file: { name, size } of the chosen file. rows: what was read from it, null until a good file is chosen.
// - problems: one message per row ('' = fine). Checked again by the server; this only marks the rows in the preview.
// - result: { imported, failed, errors } from the API.
export function useCsvImport(categories: Category[] | null) {
  const { t } = useTranslation();
  const [file, setFile] = useState<{ name: string; size: number } | null>(null);
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [fileError, setFileError] = useState('');
  const [result, setResult] = useState<AnswerOf<'POST /transactions/import'> | null>(null);
  const { busy: importing, error: importError, setError: setImportError, run } = useRequest();
  const latest = useRef<File | null>(null);

  const problems = useMemo(() => (rows ?? []).map((row) => validateImportRow(row, categories ?? [])), [rows, categories]);

  async function readFile(chosen: File | undefined) {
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
      if (parsed.rows) setRows(parsed.rows);
      else setFileError(parsed.error);
    } catch {
      setFileError(t('import.unreadable'));
    }
  }

  // Every row is sent (also the marked ones), so the row numbers of the answer match the preview.
  // A row whose amount is still text goes along: the server refuses it and says why
  const importRows = () => run(async () => setResult(await importTransactions(rows as BodyOf<'POST /transactions/import'>['rows'])));

  return { file, rows, problems, fileError, importing, importError, result, readFile, importRows };
}
