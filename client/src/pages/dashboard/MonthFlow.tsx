import { useTranslation } from 'react-i18next';
import { formatPercent, formatVnd } from '../../utils/format.ts';
import { formatMonth } from '../../utils/vnDate.ts';
import FittingNumber from '../../components/Amount/FittingNumber.tsx';
import Vnd from '../../components/Amount/Vnd.tsx';
import styles from './MonthFlow.module.css';
import type { DashboardNumbers } from './waitingSummary.ts';

const written = (value: number | undefined) => (value === undefined ? undefined : formatVnd(value));

// The share of the income that is still there. Money set aside for savings was not spent, so it counts as kept, and the words
// say so: income minus expense, the number above it, does not count it.
// share: undefined while the numbers load. Then the same words hold its place, however many lines they take.
function Kept({ share }: { share?: number }) {
  const { t } = useTranslation();
  const waiting = share === undefined;
  return (
    <span className={waiting ? styles.waiting : undefined} aria-hidden={waiting || undefined}>
      {t('dashboard.notSpent', { percent: formatPercent(waiting ? 50 : share) })}
    </span>
  );
}

// The month in three numbers, read as one line: what came in, what went out (what was really spent, and what went into
// savings), and what is left of it. All from GET /api/stats/summary; while they load they are undefined and their places are kept.
export default function MonthFlow({ month, summary }: { month: string; summary: DashboardNumbers }) {
  const { t } = useTranslation();
  const { totalIncome, totalExpense, balance } = summary;
  const waiting = totalExpense === undefined;
  const actual = summary.actualExpense ?? totalExpense;
  const saving = waiting ? undefined : (summary.savingExpense ?? 0);
  const known = totalIncome !== undefined && actual !== undefined;
  const kept = known && totalIncome > 0 ? Math.round(((totalIncome - actual) / totalIncome) * 100) : 0;

  return (
    <section className={styles.flow} aria-label={t('common.totalsFor', { period: formatMonth(month) })}>
      <article className={styles.part} data-hue="income">
        <span className={styles.label}>{t('common.totalIncome')}</span>
        <FittingNumber value={written(totalIncome)} className={styles.income} data-testid="stat-income" />
      </article>

      <article className={styles.part}>
        <span className={styles.label}>{t('dashboard.spentPart')}</span>
        <FittingNumber value={written(actual)} data-testid="stat-expense-actual" />
        <span className={styles.below}>
          <span>
            {t('transactions.label.saving')}{' '}
            <b data-testid="stat-expense-saving">
              <Vnd value={saving} />
            </b>
          </span>
          <span>
            {t('common.totalExpense')}{' '}
            <b data-testid="stat-expense">
              <Vnd value={totalExpense} />
            </b>
          </span>
        </span>
      </article>

      <article className={`${styles.part} ${styles.net}`}>
        <span className={styles.label}>{t('common.net')}</span>
        <FittingNumber value={written(balance)} data-testid="stat-balance" />
        {(waiting || kept > 0) && (
          <span className={styles.below}>
            <Kept share={waiting ? undefined : kept} />
          </span>
        )}
      </article>
    </section>
  );
}
