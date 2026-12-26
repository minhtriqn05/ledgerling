import { useTranslation } from 'react-i18next';
import { getTransactions } from '../../api/transactions.js';
import { useLoad } from '../../hooks/useLoad.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import CardNote from './CardNote.jsx';
import TransactionRows from './TransactionRows.jsx';
import styles from './DayTransactions.module.css';

// The API gives at most this many transactions at once; "View all" has the rest of a busier day
const LIMIT = 100;

// The expenses a day is made of, and below them its other transactions (income and debts), which are in no expense total.
// day: 'YYYY-MM-DD'
export default function DayTransactions({ day }) {
  const { t } = useTranslation();
  const { data, loading, error, reload, refresh } = useLoad(() => getTransactions({ from: day, to: day, limit: LIMIT }), [day]);
  useLiveRefresh(['transactions', 'categories', 'debts', 'goals'], refresh);

  if (loading) return <LoadingState skeleton="rows" count={2}>{t('dashboard.dayLoading')}</LoadingState>;
  if (error) return <CardNote text={t('dashboard.dayFailed')} onRetry={reload} />;

  const expenses = data.items.filter((transaction) => transaction.type === 'expense');
  const others = data.items.filter((transaction) => transaction.type !== 'expense');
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
