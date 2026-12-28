import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSpending } from '../../hooks/useSpending.ts';
import { currentMonth, formatMonthInside } from '../../utils/vnDate.ts';
import CategoryBars from '../../components/CategoryBars/CategoryBars.tsx';
import styles from './SpendingAside.module.css';

const AT_MOST = 5;

// Beside the list on a wide screen: the categories that cost the most in the month, compared with the month before, and what can be
// done with the whole list (children)
export default function SpendingAside({ month, children }: { month: string; children: ReactNode }) {
  const { t } = useTranslation();
  const { totals = [], spent } = useSpending(month);
  const title = month === currentMonth() ? t('transactions.mostSpent') : t('transactions.mostSpentIn', { month: formatMonthInside(month) });

  return (
    <aside className={styles.aside} aria-label={t('transactions.aside')}>
      {totals.length > 0 && (
        <>
          <h2>{title}</h2>
          <CategoryBars totals={totals.slice(0, AT_MOST)} spent={spent} month={month} />
        </>
      )}
      <div className={styles.actions}>{children}</div>
    </aside>
  );
}
