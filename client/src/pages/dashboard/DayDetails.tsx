import { useEffect, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { formatVnd } from '../../utils/format.ts';
import { dayTransactionsPath, formatLongDay } from '../../utils/reports.ts';
import IconButton from '../../components/IconButton/IconButton.tsx';
import DayTransactions from './DayTransactions.tsx';
import ViewAllButton from './ViewAllButton.tsx';
import { dayTotal } from './dayAmounts.ts';
import styles from './DayDetails.module.css';

// The day chosen in the daily chart, under it: the total with its two parts, and the transactions of the day.
// day: 'YYYY-MM-DD'. actual, saving: the amounts of its column.
interface DayDetailsProps {
  day: string;
  actual: number;
  saving: number;
  onClose: () => void;
}

export default function DayDetails({ day, actual, saving, onClose }: DayDetailsProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const ref = useRef<HTMLElement>(null);
  const label = formatLongDay(day);

  // On a phone the list of the day opens below the window: whoever pressed a day wants to see it
  useEffect(() => {
    // jsdom has no scrollIntoView
    ref.current?.scrollIntoView?.({ block: 'nearest' });
  }, [day]);

  return (
    <section ref={ref} className={styles.details} aria-labelledby={titleId}>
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
