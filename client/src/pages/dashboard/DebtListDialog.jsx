import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getDebts } from '../../api/debts.js';
import { useLoad } from '../../hooks/useLoad.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { daysToDue, debtTotals } from '../../utils/debts.js';
import { formatDate, formatVnd } from '../../utils/format.js';
import { formatDaysLeft } from '../../utils/goals.js';
import Modal from '../../components/Modal/Modal.jsx';
import Button from '../../components/Button/Button.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
import styles from './DebtListDialog.module.css';

// The debts behind "Còn phải trả" (kind 'borrow') or "Còn phải thu" (kind 'lend') on the Dashboard: every open debt with
// its person, what is left, what was paid so far and its due date. Paying one back is on the Debts page.
export default function DebtListDialog({ kind, onClose }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: debts, loading, error, reload, refresh } = useLoad(() => getDebts({ status: 'open', kind }), [kind]);
  useLiveRefresh(['debts', 'transactions'], refresh);
  const borrowed = kind === 'borrow';

  function renderDebt(debt) {
    const days = daysToDue(debt);
    return (
      <li key={debt._id} className={styles.row}>
        <span className={styles.main}>
          <strong>{debt.person}</strong>
          <span>
            {t(borrowed ? 'debts.history.summaryBorrow' : 'debts.history.summaryLend', {
              paid: formatVnd(debt.paid),
              principal: formatVnd(debt.principal),
            })}
          </span>
          {days !== null && (
            <span className={days < 0 ? styles.late : ''}>
              {t('debts.dueDate')}: {formatDate(debt.dueDate)} · {formatDaysLeft(days)}
            </span>
          )}
        </span>
        <span className={`${styles.left} ${borrowed ? styles.expense : styles.income}`}>
          <strong>{formatVnd(debt.remaining)}</strong>
          <span>{t(borrowed ? 'debts.leftToPay' : 'debts.leftToCollect')}</span>
        </span>
      </li>
    );
  }

  function renderBody() {
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (loading) return <LoadingState skeleton="rows" count={2}>{t('debts.loading')}</LoadingState>;
    if (debts.length === 0) return <p className={styles.none}>{t(borrowed ? 'dashboard.nothingPayable' : 'dashboard.nothingReceivable')}</p>;

    const totals = debtTotals(debts);
    return (
      <>
        <p className={styles.total}>
          <span>{t(borrowed ? 'debts.payable' : 'debts.receivable')}</span>
          <strong data-testid="debt-list-total">{formatVnd(borrowed ? totals.payable : totals.receivable)}</strong>
        </p>
        <ul className={styles.list}>{debts.map(renderDebt)}</ul>
      </>
    );
  }

  return (
    <Modal title={t(borrowed ? 'debts.payable' : 'debts.receivable')} onClose={onClose}>
      {renderBody()}
      <div className={styles.actions}>
        <Button variant="secondary" onClick={onClose}>
          {t('common.close')}
        </Button>
        <Button icon="debt" onClick={() => navigate('/debts')}>
          {t('dashboard.openDebts')}
        </Button>
      </div>
    </Modal>
  );
}
