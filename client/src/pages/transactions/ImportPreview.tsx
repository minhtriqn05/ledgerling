import { useTranslation } from 'react-i18next';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import LongList, { STEP } from '../../components/LongList/LongList.tsx';
import type { ImportRow } from '../../utils/csvImport.ts';
import { formatForeign, formatSignedVnd } from '../../utils/format.ts';
import styles from './ImportPreview.module.css';

// What is no number stays as it was typed: the row has a problem then
function amountOf({ amount, currency, type }: ImportRow) {
  if (typeof amount !== 'number') return amount;
  const code = currency.toUpperCase();
  if (code && code !== 'VND') return formatForeign(amount, code);
  return formatSignedVnd(amount, type === 'income' ? 'income' : 'expense');
}

interface Line {
  row: ImportRow;
  number: number;
  problem: string;
}

function PreviewLine({ line: { row, number, problem } }: { line: Line }) {
  const { t } = useTranslation();
  const about = [row.date, row.category, ...row.tags.map((tag) => `#${tag}`)].filter(Boolean).join(' · ');
  return (
    <li className={styles.line} data-wrong={problem ? '' : undefined}>
      <CategoryMark category={{ name: row.category, icon: null }} size={44} />
      <span className={styles.words}>
        <b>{row.note || row.category || t('import.rowNumber', { row: number })}</b>
        <small>{about}</small>
        {problem && (
          <small className={styles.problem}>
            {t('import.rowNumber', { row: number })} {problem}
          </small>
        )}
      </span>
      <span className={styles.amount}>{amountOf(row)}</span>
    </li>
  );
}

// The rows that were read from the file. problems: one message per row, '' when it is fine; a row with one is left out.
// They keep the order of the file. When they do not all fit in the first part, the ones with a problem come first.
export default function ImportPreview({ rows, problems }: { rows: ImportRow[]; problems: string[] }) {
  const { t } = useTranslation();
  const lines: Line[] = rows.map((row, index) => ({ row, number: index + 1, problem: problems[index] ?? '' }));
  if (lines.length > STEP) lines.sort((a, b) => Number(Boolean(b.problem)) - Number(Boolean(a.problem)));

  return (
    <LongList items={lines}>
      {(shown) => (
        <ul className={styles.list} aria-label={t('import.preview')}>
          {shown.map((line) => (
            <PreviewLine key={line.number} line={line} />
          ))}
        </ul>
      )}
    </LongList>
  );
}
