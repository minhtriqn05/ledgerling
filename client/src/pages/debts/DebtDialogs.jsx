import { AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../context/ToastContext.jsx';
import DebtFormDialog from './DebtFormDialog.jsx';
import DebtHistoryDialog from './DebtHistoryDialog.jsx';
import DeleteDebtDialog from './DeleteDebtDialog.jsx';
import PaymentDialog from './PaymentDialog.jsx';

// The dialogs of the Debts page. dialog says which one is open: null, { type: 'form', debt, kind } (debt = null for a new
// one), { type: 'pay', debt }, { type: 'history', debt } or { type: 'delete', debt }. data: what useDebts gives.
export default function DebtDialogs({ dialog, data, onClose }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { wallets, categories, refresh } = data;

  function closeAndRefresh(message) {
    toast.success(message);
    onClose();
    refresh();
  }

  return (
    <AnimatePresence>
      {dialog?.type === 'form' && (
        <DebtFormDialog
          key="form"
          debt={dialog.debt}
          kind={dialog.kind}
          wallets={wallets.data ?? []}
          categories={categories.data ?? []}
          onSaved={() => closeAndRefresh(dialog.debt ? t('debts.updated') : t('debts.added'))}
          onClose={onClose}
        />
      )}
      {dialog?.type === 'pay' && (
        <PaymentDialog
          key="pay"
          debt={dialog.debt}
          wallets={wallets.data ?? []}
          categories={categories.data}
          categoriesFailed={Boolean(categories.error)}
          onReloadCategories={categories.reload}
          onSaved={() => closeAndRefresh(t(dialog.debt.kind === 'borrow' ? 'debts.repaid' : 'debts.collectedDone'))}
          onClose={onClose}
        />
      )}
      {dialog?.type === 'history' && <DebtHistoryDialog key="history" debt={dialog.debt} onChanged={refresh} onClose={onClose} />}
      {dialog?.type === 'delete' && (
        <DeleteDebtDialog key="delete" debt={dialog.debt} onDeleted={() => closeAndRefresh(t('debts.deleted'))} onClose={onClose} />
      )}
    </AnimatePresence>
  );
}
