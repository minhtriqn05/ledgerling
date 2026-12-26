import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getDebt } from '../../api/debts.js';
import { deleteTransaction } from '../../api/transactions.js';
import { getErrorMessage } from '../../api/axios.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDate, formatVnd } from '../../utils/format.js';
import { amountTone, formatTransactionAmount, isDebtOpening } from '../../utils/transactionKinds.js';
import Modal from '../../components/Modal/Modal.jsx';
import Button from '../../components/Button/Button.jsx';
import IconButton from '../../components/IconButton/IconButton.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
// The same list as the history of a savings goal
import styles from '../goals/HistoryDialog.module.css';

// Every transaction of one debt, newest first: the payments (with a delete button for one made by mistake) and, at the
// bottom, the transaction that opened it. It loads the debt itself. onChanged() runs after a payment was deleted.
export default function DebtHistoryDialog({ debt, onChanged, onClose }) {
  const { t } = useTranslation();
  // The debt with its history, or null while loading
  const [full, setFull] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [deletingId, setDeletingId] = useState(null);
  const toast = useToast();

  useEffect(() => {
    let cancelled = false; // StrictMode runs effects twice in dev; ignore the first run's answer
    getDebt(debt._id)
      .then((data) => {
        if (!cancelled) setFull(data);
      })
      .catch((err) => {
        if (cancelled) return;
        // What was on screen is out of date (a payment was just deleted), so "Try again" starts from nothing
        setFull(null);
        setLoadError(getErrorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [debt._id, reloadKey]);

  function retry() {
    setLoadError('');
    setReloadKey((key) => key + 1);
  }

  async function handleDelete(entry) {
    setDeletingId(entry._id);
    try {
      await deleteTransaction(entry._id);
      toast.success(t('debts.history.deleted'));
      // Its row goes at once: a second click on it would ask for the same delete again. The sums come with the new history.
      setFull((current) => ({ ...current, history: current.history.filter((item) => item._id !== entry._id) }));
      setReloadKey((key) => key + 1);
      onChanged();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  }

  function renderBody() {
    if (loadError) return <ErrorState message={loadError} onRetry={retry} />;
    if (!full) return <LoadingState>{t('debts.history.loading')}</LoadingState>;
    const borrowed = full.kind === 'borrow';

    return (
      <>
        <p className={styles.summary}>
          {t(borrowed ? 'debts.history.summaryBorrow' : 'debts.history.summaryLend', {
            paid: formatVnd(full.paid),
            principal: formatVnd(full.principal),
          })}
        </p>
        <ul className={styles.list}>
          {full.history.map((entry) => {
            const opening = isDebtOpening(entry);
            return (
              <li key={entry._id} className={styles.row}>
                <div className={styles.main}>
                  <span className={styles.kind}>{opening ? t(`debts.kind.${full.kind}`) : entry.category?.name}</span>
                  <span className={styles.meta}>
                    {formatDate(entry.date)}
                    {entry.wallet && ` · ${entry.wallet.name}`}
                    {entry.note && ` · ${entry.note}`}
                  </span>
                </div>
                <span className={`${styles.amount} ${styles[amountTone(entry)]}`}>{formatTransactionAmount(entry)}</span>
                {opening ? (
                  <span aria-hidden="true" />
                ) : (
                  <IconButton
                    needsNetwork
                    icon="trash"
                    size={16}
                    danger
                    label={t('debts.history.deletePayment', { amount: formatVnd(entry.amount) })}
                    disabled={deletingId !== null}
                    onClick={() => handleDelete(entry)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      </>
    );
  }

  return (
    <Modal title={t('debts.history.title', { name: debt.person })} onClose={onClose} busy={deletingId !== null}>
      <div className={styles.body}>
        {renderBody()}
        <div className={styles.actions}>
          <Button variant="secondary" onClick={onClose} disabled={deletingId !== null} data-autofocus>
            {t('common.done')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
