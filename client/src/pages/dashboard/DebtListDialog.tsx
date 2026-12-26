import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Debt } from '../../api/types.ts';
import { allDebts } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { daysToDue, debtTotals } from '../../utils/debts.ts';
import { formatDate, formatVnd } from '../../utils/format.ts';
import { formatDaysLeft } from '../../utils/goals.ts';
import Button from '../../components/Button/Button.tsx';
import DialogActions from '../../components/Dialog/DialogActions.tsx';
import Modal from '../../components/Modal/Modal.tsx';
import ModalBody from '../../components/Modal/ModalBody.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import LongList from '../../components/LongList/LongList.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import styles from './DebtListDialog.module.css';

// What the user borrowed is still to pay back, what the user lent is still to collect.
// total: which of the debtTotals() it is. The others are the keys of the words.
const KINDS = {
  borrow: {
    total: 'payable',
    title: 'debts.payable',
    none: 'dashboard.nothingPayable',
    paidSoFar: 'debts.history.summaryBorrow',
  },
  lend: {
    total: 'receivable',
    title: 'debts.receivable',
    none: 'dashboard.nothingReceivable',
    paidSoFar: 'debts.history.summaryLend',
  },
} as const;

// The person, what was paid so far, the due date when there is one, and what is left
function DebtRow({ debt }: { debt: Debt }) {
  const { t } = useTranslation();
  const days = daysToDue(debt);

  return (
    <li className={styles.row}>
      <span className={styles.main}>
        <strong>{debt.person}</strong>
        <span>{t(KINDS[debt.kind].paidSoFar, { paid: formatVnd(debt.paid), principal: formatVnd(debt.principal) })}</span>
        {days !== null && (
          <span className={days < 0 ? styles.late : ''}>
            {t('debts.dueDate')}: {formatDate(debt.dueDate!)} · {formatDaysLeft(days)}
          </span>
        )}
      </span>
      <strong className={`${styles.left} ${styles[debt.kind]}`}>{formatVnd(debt.remaining)}</strong>
    </li>
  );
}

// The debts behind "Còn phải trả" (kind 'borrow') or "Còn phải thu" (kind 'lend') on the Dashboard: every open debt and
// their total. Paying one back is on the Debts page.
export default function DebtListDialog({ kind, onClose }: { kind: Debt['kind']; onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useAnswer(allDebts);
  const debts = data?.filter((debt) => debt.status === 'open' && debt.kind === kind);
  const { total, title, none } = KINDS[kind];

  function renderBody() {
    if (loading) return <LoadingState skeleton="rows" count={2}>{t('debts.loading')}</LoadingState>;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    // Not loading and no error: the answer is there
    if (debts!.length === 0) return <p className={styles.none}>{t(none)}</p>;

    return (
      <>
        <p className={styles.total}>
          <span>{t('common.total')}</span>
          <strong data-testid="debt-list-total">{formatVnd(debtTotals(debts!)[total])}</strong>
        </p>
        <LongList items={debts!}>
          {(shown) => (
            <ul className={styles.list}>
              {shown.map((debt) => (
                <DebtRow key={debt._id} debt={debt} />
              ))}
            </ul>
          )}
        </LongList>
      </>
    );
  }

  return (
    <Modal title={t(title)} onClose={onClose}>
      <ModalBody>{renderBody()}</ModalBody>
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          {t('common.close')}
        </Button>
        <Button icon="debt" onClick={() => navigate('/debts')}>
          {t('dashboard.openDebts')}
        </Button>
      </DialogActions>
    </Modal>
  );
}
