import { useTranslation } from 'react-i18next';
import { transactionsWith } from '../../data/queries.ts';
import { useTransactionList } from '../../data/useTransactionList.ts';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import CardNote from './CardNote.tsx';
import TransactionRows from './TransactionRows.tsx';
import styles from './DayTransactions.module.css';

// The API gives at most this many transactions at once; "View all" has the rest of a busier day
const LIMIT = 100;

// The expenses a day is made of, and below them its other transactions (income and debts), which are in no expense total.
// day: 'YYYY-MM-DD'
export default function DayTransactions({ day }: { day: string }) {
  const { t } = useTranslation();
  const { data, loading, error, reload } = useTransactionList(transactionsWith({ from: day, to: day, limit: LIMIT }));

  if (loading) return <LoadingState skeleton="rows" count={2}>{t('dashboard.dayLoading')}</LoadingState>;
  if (error) return <CardNote text={t('dashboard.dayFailed')} onRetry={reload} />;

  // Not loading and no error: the answer is there
  const expenses = data!.items.filter((transaction) => transaction.type === 'expense');
  const others = data!.items.filter((transaction) => transaction.type !== 'expense');
  return (
    <>
      {expenses.length > 0 ? <TransactionRows transactions={expenses} showDate={false} /> : <CardNote text={t('dashboard.dayEmpty')} />}
      {others.length > 0 && (
        <>
          <h4 className={styles.others}>{t('dashboard.dayOthers')}</h4>
          <TransactionRows transactions={others} showDate={false} />
        </>
      )}
    </>
  );
}
