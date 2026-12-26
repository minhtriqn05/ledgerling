import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { deleteDebt } from '../../api/debts.js';
import { getErrorMessage } from '../../api/axios.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatVnd } from '../../utils/format.js';
import Modal from '../../components/Modal/Modal.jsx';
import Button from '../../components/Button/Button.jsx';
// Same layout as the "Delete this transaction?" dialog, so it uses the same styles
import styles from '../../components/Modal/ConfirmDelete.module.css';

// "Are you sure?" step before a debt and all its transactions are deleted. onDeleted(debt) runs after the API said OK.
export default function DeleteDebtDialog({ debt, onDeleted, onClose }) {
  const { t } = useTranslation();
  const [deleting, setDeleting] = useState(false);
  const toast = useToast();

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteDebt(debt._id);
      onDeleted(debt);
    } catch (err) {
      toast.error(getErrorMessage(err));
      setDeleting(false);
    }
  }

  return (
    <Modal title={t('debts.deleteQuestion')} onClose={onClose} busy={deleting}>
      <p className={styles.summary}>
        <strong>{debt.person}</strong>
        <span>
          {t(`debts.kind.${debt.kind}`)} · {formatVnd(debt.principal)}
        </span>
      </p>
      <p className={styles.text}>{t('debts.deleteText', { count: debt.payments + 1 })}</p>

      <div className={styles.actions}>
        {/* data-autofocus: keyboard users land on the safe choice (see Modal) */}
        <Button variant="secondary" onClick={onClose} disabled={deleting} data-autofocus>
          {t('common.cancel')}
        </Button>
        <Button needsNetwork variant="danger" onClick={handleDelete} disabled={deleting}>
          {deleting ? t('common.deleting') : t('common.delete')}
        </Button>
      </div>
    </Modal>
  );
}
