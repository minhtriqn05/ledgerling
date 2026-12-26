import { useTranslation } from 'react-i18next';
import { formatNumber } from '../../utils/format.js';
import styles from './ImportPreview.module.css';

// The rows that were read from the file, as a table. problems: one message per row, '' when it is fine.
export default function ImportPreview({ rows, problems }) {
  const { t } = useTranslation();

  return (
    <div className={styles.preview} role="region" aria-label={t('import.preview')} tabIndex={0}>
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
          {rows.map((row, index) => (
            <tr key={index} className={problems[index] ? styles.badRow : undefined}>
              <td className={styles.muted}>{index + 1}</td>
              <td>{row.date}</td>
              <td>{row.type}</td>
              <td>{row.category}</td>
              <td className={styles.alignRight}>{typeof row.amount === 'number' ? formatNumber(row.amount) : row.amount}</td>
              <td className={styles.note}>{row.note}</td>
              <td>{row.tags.map((tag) => `#${tag}`).join(' ')}</td>
              <td className={problems[index] ? styles.problem : styles.ok}>{problems[index] || t('import.ready')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
