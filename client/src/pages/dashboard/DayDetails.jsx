import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { formatVnd } from '../../utils/format.js';
import { dayTransactionsPath, formatLongDay } from '../../utils/reports.js';
import IconButton from '../../components/IconButton/IconButton.jsx';
import DayTransactions from './DayTransactions.jsx';
import ViewAllButton from './ViewAllButton.jsx';
import { dayTotal } from './dayAmounts.js';
import styles from './DayDetails.module.css';

// The day chosen in the daily chart, under it: the total with its two parts, and the transactions of the day.
// day: 'YYYY-MM-DD'. actual, saving: the amounts of its column.
export default function DayDetails({ day, actual, saving, onClose }) {
  const { t } = useTranslation();
  const titleId = useId();
  const label = formatLongDay(day);

  return (
    <section className={styles.details} aria-labelledby={titleId}>
      <div className={styles.header}>
        <h3 id={titleId} className={styles.title}>
          {label}
        </h3>
        <div className={styles.actions}>
          <ViewAllButton to={dayTransactionsPath(day)} />
          <IconButton icon="x" label={t('dashboard.closeDay', { day: label })} onClick={onClose} />
        </div>
      </div>

      <dl className={styles.total}>
        <div>
          <dt>{t('common.totalExpense')}</dt>
          <dd data-testid="day-total">{formatVnd(dayTotal({ actual, saving }))}</dd>
        </div>
        <div>
          <dt>{t('dashboard.spentPart')}</dt>
          <dd>{formatVnd(actual)}</dd>
        </div>
        <div>
          <dt>{t('transactions.label.saving')}</dt>
          <dd>{formatVnd(saving)}</dd>
        </div>
      </dl>

      <DayTransactions day={day} />
    </section>
  );
}
