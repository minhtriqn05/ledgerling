import { useTranslation } from 'react-i18next';
import type { MetaOf } from '../../api/types.ts';
import { formatSignedVnd, formatVnd } from '../../utils/format.ts';
import { formatMonth } from '../../utils/vnDate.ts';
import { HeroStat, HeroStats } from '../../components/PageHeader/HeroStat.tsx';
import styles from './MonthTotals.module.css';

// The three totals of the whole month in the hero. totals: what came with the list (see useTransactions), undefined while it
// is on its way: the hero keeps the place of the numbers and of the longest note then, so nothing below jumps down.
export default function MonthTotals({ month, totals }: { month: string; totals?: MetaOf<'GET /transactions'>['totals'] }) {
  const { t } = useTranslation();
  const savingNote = (amount: number) => ` ${t('transactions.savingNote', { amount: formatVnd(amount) })}`;

  return (
    <>
      <HeroStats label={t('common.totalsFor', { period: formatMonth(month) })}>
        <HeroStat
          tone="income"
          icon="arrowDownLeft"
          label={t('common.income')}
          value={totals && formatSignedVnd(totals.totalIncome, 'income')}
        />
        <HeroStat
          tone="expense"
          icon="arrowUpRight"
          label={t('common.expense')}
          value={totals && formatSignedVnd(totals.totalExpense, 'expense')}
        />
        <HeroStat icon="chart" label={t('common.net')} value={totals && formatVnd(totals.balance)} />
      </HeroStats>
      <p className={styles.note}>
        {t('transactions.totalsNote', { month: formatMonth(month) })}
        {totals && totals.savingExpense > 0 && savingNote(totals.savingExpense)}
        {!totals && (
          <span className={styles.reserve} aria-hidden="true">
            {savingNote(1000000)}
          </span>
        )}
      </p>
    </>
  );
}
