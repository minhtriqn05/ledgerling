import { useId } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getTransactions } from '../../api/transactions.js';
import { useLoad } from '../../hooks/useLoad.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { formatVnd } from '../../utils/format.js';
import { dayTransactionsPath, formatLongDay } from '../../utils/reports.js';
import Button from '../../components/Button/Button.jsx';
import IconButton from '../../components/IconButton/IconButton.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import TransactionRows from './TransactionRows.jsx';
import styles from './DayDetails.module.css';

// The API gives at most this many transactions at once; "View all" has the rest of a busier day
const LIMIT = 100;

// The day chosen in the daily chart, under it: the total with its two parts, the expenses it is made of, and below them
// the other transactions of the day (income and debts), which are in no expense total.
// day: 'YYYY-MM-DD'. actual, saving: the amounts of its column.
export default function DayDetails({ day, actual, saving, onClose }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const titleId = useId();
  const { data, loading, error, reload, refresh } = useLoad(() => getTransactions({ from: day, to: day, limit: LIMIT }), [day]);
  useLiveRefresh(['transactions', 'categories', 'debts', 'goals'], refresh);
  const label = formatLongDay(day);

  function renderTransactions() {
    if (loading) return <LoadingState skeleton="rows" count={2}>{t('dashboard.dayLoading')}</LoadingState>;
    if (error) {
      return (
        <div className={styles.failed}>
          <p className={styles.note}>{t('dashboard.dayFailed')}</p>
          <Button variant="secondary" size="sm" onClick={reload}>
            {t('common.tryAgain')}
          </Button>
        </div>
      );
    }

    const expenses = data.items.filter((transaction) => transaction.type === 'expense');
    const others = data.items.filter((transaction) => transaction.type !== 'expense');
    return (
      <>
        {expenses.length > 0 ? (
          <TransactionRows transactions={expenses} showDate={false} />
        ) : (
          <p className={styles.note}>{t('dashboard.dayEmpty')}</p>
        )}
        {others.length > 0 && (
          <>
            <h4 className={styles.others}>{t('dashboard.dayOthers')}</h4>
            <TransactionRows transactions={others} showDate={false} />
          </>
        )}
      </>
    );
  }

  return (
    <section className={styles.details} aria-labelledby={titleId}>
      <div className={styles.header}>
        <h3 id={titleId} className={styles.title}>
          {label}
        </h3>
        <div className={styles.actions}>
          <Button variant="secondary" size="sm" onClick={() => navigate(dayTransactionsPath(day))}>
            {t('common.viewAll')}
          </Button>
          <IconButton icon="x" label={t('dashboard.closeDay', { day: label })} onClick={onClose} />
        </div>
      </div>

      <dl className={styles.total}>
        <div>
          <dt>{t('common.totalExpense')}</dt>
          <dd data-testid="day-total">{formatVnd(actual + saving)}</dd>
        </div>
        <div>
          <dt>{t('dashboard.spentPart')}</dt>
          <dd>{formatVnd(actual)}</dd>
        </div>
        <div>
          <dt>{t('transactions.label.saving')}</dt>
          <dd>{formatVnd(saving)}</dd>
        </div>
      </dl>

      {renderTransactions()}
    </section>
  );
}
