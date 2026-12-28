import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { nearDay } from '../../utils/nearDay.ts';
import { formatVnd } from '../../utils/format.ts';
import { formatMonthTitle, formatWeekdayName } from '../../utils/vnDate.ts';
import styles from './DayGroup.module.css';

interface DayGroupProps {
  day: string | null;
  month: string; // the one of the page
  spent?: number;
  children: ReactNode;
}

// The transactions of one day, next to its number, its name and what was spent. A day of another month, in a search, says which one.
// Without a day it is only the list.
export default function DayGroup({ day, month, spent, children }: DayGroupProps) {
  const { t } = useTranslation();
  const id = useId();
  if (!day) return <ul className={styles.rows}>{children}</ul>;

  const near = nearDay(day, t);
  return (
    <section aria-labelledby={id} className={styles.group} data-testid="day-group" data-day={day}>
      <h2 id={id} className={styles.heading}>
        <b>{Number(day.slice(8))}</b> <span>{near ?? formatWeekdayName(day)}</span>{' '}
        <small>
          {!day.startsWith(month) && `${formatMonthTitle(day.slice(0, 7))}. `}
          {spent !== undefined && (spent > 0 ? t('transactions.daySpent', { amount: formatVnd(spent) }) : t('transactions.dayNothing'))}
        </small>
      </h2>
      <ul className={styles.rows}>{children}</ul>
    </section>
  );
}
