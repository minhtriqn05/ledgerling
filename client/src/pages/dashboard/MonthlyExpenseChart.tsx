import { useTranslation } from 'react-i18next';
import Plot from '../../components/Chart/Plot.tsx';
import { useGrowsIn } from '../../components/Chart/useGrowsIn.ts';
import { formatCompact, formatVnd } from '../../utils/format.ts';
import { formatMonthTitle } from '../../utils/vnDate.ts';
import styles from './MonthlyExpenseChart.module.css';

export interface CapsuleMonth {
  month: string;
  label: string;
  expense: number;
}

// Expense of the last months: tall capsules on a track, the amount above each one, in the style of docs/ui-style.md §9.
// data: [{ month: 'YYYY-MM', label: 'Oct', expense }], selected: the 'YYYY-MM' that is lit with the aurora.
export default function MonthlyExpenseChart({ data, selected }: { data: CapsuleMonth[]; selected: string }) {
  const { t } = useTranslation();
  const grows = useGrowsIn('dashboard-months');
  const biggest = Math.max(...data.map(({ expense }) => expense), 1);

  return (
    <Plot
      className={styles.chart}
      label={t('dashboard.barLabel')}
      readings={data.map(({ month, expense }) => ({ title: formatMonthTitle(month), rows: [{ name: t('common.expense'), value: formatVnd(expense) }] }))}
      names={data.map(({ label }) => label)}
      start={data.length - 1}
    >
      {() => (
        <div className={`${styles.tracks} ${grows ? styles.grows : ''}`} aria-hidden="true">
          {data.map(({ month, expense }) => (
            <span key={month} data-track data-empty={expense > 0 ? undefined : true} className={styles.track} style={{ '--share': Math.max(expense / biggest, 0) }}>
              {/* A month that took back more savings than it spent is below 0 and has no capsule */}
              {expense > 0 && <i className={month === selected ? styles.selected : undefined} />}
              {expense > 0 && <b>{formatCompact(expense)}</b>}
            </span>
          ))}
        </div>
      )}
    </Plot>
  );
}
