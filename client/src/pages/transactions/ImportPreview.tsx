import { useTranslation } from 'react-i18next';
import LongList, { STEP } from '../../components/LongList/LongList.tsx';
import type { ImportRow } from '../../utils/csvImport.ts';
import { formatForeign, formatNumber } from '../../utils/format.ts';
import styles from './ImportPreview.module.css';

// What is no number stays as it was typed: the row has a problem then
function amountOf({ amount, currency }: ImportRow) {
  if (typeof amount !== 'number') return amount;
  const code = currency.toUpperCase();
  return code && code !== 'VND' ? formatForeign(amount, code) : formatNumber(amount);
}

// The rows that were read from the file, as a table. problems: one message per row, '' when it is fine.
// They keep the order of the file. When they do not all fit in the first part, the ones with a problem come first.
export default function ImportPreview({ rows, problems }: { rows: ImportRow[]; problems: string[] }) {
  const { t } = useTranslation();
  const lines = rows.map((row, index) => ({ row, number: index + 1, problem: problems[index] }));
  if (lines.length > STEP) lines.sort((a, b) => Number(Boolean(b.problem)) - Number(Boolean(a.problem)));

  return (
    <div className={styles.preview} role="region" aria-label={t('import.preview')} tabIndex={0}>
      <LongList items={lines}>
        {(shown) => (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>{t('import.row')}</th>
                <th>{t('common.date')}</th>
                <th>{t('common.type')}</th>
                <th>{t('common.category')}</th>
                <th className={styles.alignRight}>{t('common.amount')}</th>
                <th>{t('common.note')}</th>
                <th>{t('common.tags')}</th>
                <th>{t('import.status')}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map(({ row, number, problem }) => (
                <tr key={number} className={problem ? styles.badRow : undefined}>
                  <td className={styles.muted}>{number}</td>
                  <td>{row.date}</td>
                  <td>{row.type}</td>
                  <td>{row.category}</td>
                  <td className={styles.alignRight}>{amountOf(row)}</td>
                  <td className={styles.note}>{row.note}</td>
                  <td>{row.tags.map((tag) => `#${tag}`).join(' ')}</td>
                  <td className={problem ? styles.problem : styles.ok}>{problem || t('import.ready')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </LongList>
    </div>
  );
}
