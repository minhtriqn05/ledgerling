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

// What the user borrowed is still to pay back, what the user lent is still to collect.
// total: which of the debtTotals() it is. The others are the keys of the words.
const KINDS = {
  borrow: {
    total: 'payable',
    title: 'debts.payable',
    none: 'dashboard.nothingPayable',
    paidSoFar: 'debts.history.summaryBorrow',
    left: 'debts.leftToPay',
  },
  lend: {
    total: 'receivable',
    title: 'debts.receivable',
    none: 'dashboard.nothingReceivable',
    paidSoFar: 'debts.history.summaryLend',
    left: 'debts.leftToCollect',
  },
};

// The person, what was paid so far, the due date when there is one, and what is left
function DebtRow({ debt }) {
  const { t } = useTranslation();
  const { paidSoFar, left } = KINDS[debt.kind];
  const days = daysToDue(debt);

  return (
    <li className={styles.row}>
      <span className={styles.main}>
        <strong>{debt.person}</strong>
        <span>{t(paidSoFar, { paid: formatVnd(debt.paid), principal: formatVnd(debt.principal) })}</span>
        {days !== null && (
          <span className={days < 0 ? styles.late : ''}>
            {t('debts.dueDate')}: {formatDate(debt.dueDate)} · {formatDaysLeft(days)}
          </span>
        )}
      </span>
      <span className={`${styles.left} ${styles[debt.kind]}`}>
        <strong>{formatVnd(debt.remaining)}</strong>
        <span>{t(left)}</span>
      </span>
    </li>
  );
}

// The debts behind "Còn phải trả" (kind 'borrow') or "Còn phải thu" (kind 'lend') on the Dashboard: every open debt and
// their total. Paying one back is on the Debts page.
export default function DebtListDialog({ kind, onClose }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: debts, loading, error, reload, refresh } = useLoad(() => getDebts({ status: 'open', kind }), [kind]);
  useLiveRefresh(['debts', 'transactions'], refresh);
  const { total, title, none } = KINDS[kind];

  function renderBody() {
    if (loading) return <LoadingState skeleton="rows" count={2}>{t('debts.loading')}</LoadingState>;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (debts.length === 0) return <p className={styles.none}>{t(none)}</p>;

    return (
      <>
        <p className={styles.total}>
          <span>{t(title)}</span>
          <strong data-testid="debt-list-total">{formatVnd(debtTotals(debts)[total])}</strong>
        </p>
        <ul className={styles.list}>
          {debts.map((debt) => (
            <DebtRow key={debt._id} debt={debt} />
          ))}
        </ul>
      </>
    );
  }

  return (
    <Modal title={t(title)} onClose={onClose}>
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
