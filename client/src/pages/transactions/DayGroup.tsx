import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { addDays } from '../../utils/datePicker.ts';
import { formatSignedVnd } from '../../utils/format.ts';
import { formatWeekday, todayInput } from '../../utils/vnDate.ts';
import styles from './DayGroup.module.css';

interface DayGroupProps {
  day: string | null;
  net?: number;
  children: ReactNode;
}

// The transactions of one day under its name, which stays at the top while they scroll by, with what came in minus what
// went out. Without a day it is only the list.
export default function DayGroup({ day, net, children }: DayGroupProps) {
  const { t } = useTranslation();
  const id = useId();
  if (!day) return <ul className={styles.rows}>{children}</ul>;

  const today = todayInput();
  const near = day === today ? t('datePicker.today') : day === addDays(today, -1) ? t('common.yesterday') : null;
  return (
    <section aria-labelledby={id} className={styles.group}>
      <h2 id={id} className={styles.heading}>
        <span>
          {near && <b>{near} · </b>}
          {formatWeekday(day)}
        </span>
        {net !== undefined && <span className={styles.net}>{formatSignedVnd(Math.abs(net), net < 0 ? 'expense' : 'income')}</span>}
      </h2>
      <ul className={styles.rows}>{children}</ul>
    </section>
  );
}
