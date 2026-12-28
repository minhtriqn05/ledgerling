import { useTranslation } from 'react-i18next';
import { summaryOf } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import Vnd from '../../components/Amount/Vnd.tsx';
import MonthPicker from '../../components/MonthPicker/MonthPicker.tsx';
import PageHeader from '../../components/PageHeader/PageHeader.tsx';
import type { TransactionsList } from './useTransactions.ts';
import styles from './TransactionsHeader.module.css';

// The month, and what came in and went out in it, whatever the filters of the list are. list: what useTransactions() gives.
export default function TransactionsHeader({ list }: { list: TransactionsList }) {
  const { t } = useTranslation();
  const { filters, change } = list;
  const { data: summary, changing } = useAnswer(summaryOf(filters.month), { keepPrevious: true });
  // The numbers of another month do not stand next to the name of this one
  const totals = changing ? undefined : summary;

  return (
    <PageHeader
      object="arrows"
      title={t('nav.transactions')}
      lead={
        <>
          {/* Picking a month leaves the range of days */}
          <MonthPicker month={filters.month} onChange={(month) => change({ month, from: '', to: '' })} />
          <p className={styles.sums}>
            <span>
              {t('transactions.moneyIn')}{' '}
              <b data-testid="month-income">
                <Vnd value={totals?.totalIncome} />
              </b>
            </span>
            <span>
              {t('transactions.moneyOut')}{' '}
              <b data-testid="month-expense">
                <Vnd value={totals?.totalExpense} />
              </b>
            </span>
          </p>
        </>
      }
    />
  );
}
