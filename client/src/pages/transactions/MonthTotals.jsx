import { useTranslation } from 'react-i18next';
import { formatSignedVnd, formatVnd } from '../../utils/format.js';
import { formatMonth } from '../../utils/vnDate.js';
import { HeroStat, HeroStats } from '../../components/PageHeader/HeroStat.jsx';
import Skeleton from '../../components/Skeleton/Skeleton.jsx';
import styles from './MonthTotals.module.css';

// The three totals of the whole month in the hero. summary: what getSummary(month) gives, null while it is on its way:
// the hero keeps the place of the numbers then, so the filters and the list below never jump down when they arrive.
export default function MonthTotals({ month, summary }) {
  const { t } = useTranslation();
  const value = (format) => (summary ? format() : <Skeleton width="8ch" height="calc(1em * var(--line-height-tight))" />);

  return (
    <>
      <HeroStats label={t('common.totalsFor', { period: formatMonth(month) })}>
        <HeroStat
          tone="income"
          icon="arrowDownLeft"
          label={t('common.income')}
          value={value(() => formatSignedVnd(summary.totalIncome, 'income'))}
        />
        <HeroStat
          tone="expense"
          icon="arrowUpRight"
          label={t('common.expense')}
          value={value(() => formatSignedVnd(summary.totalExpense, 'expense'))}
        />
        <HeroStat icon="wallet" label={t('transactions.net')} value={value(() => formatVnd(summary.balance))} />
      </HeroStats>
      <p className={styles.note}>
        {t('transactions.totalsNote', { month: formatMonth(month) })}
        {summary?.savingExpense > 0 && ` ${t('transactions.savingNote', { amount: formatVnd(summary.savingExpense) })}`}
      </p>
    </>
  );
}
