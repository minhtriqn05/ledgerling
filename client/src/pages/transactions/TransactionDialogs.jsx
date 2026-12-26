import { AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../context/ToastContext.jsx';
import ImportDialog from './ImportDialog.jsx';
import TransactionDrawer from './TransactionDrawer.jsx';
import TransactionFormDialog from './TransactionFormDialog.jsx';

// The drawer and the form of one transaction, and the import. dialog: the open one (see TransactionsPage); onChange opens
// another one, or none with null. list: what useTransactions() gives.
export default function TransactionDialogs({ dialog, onChange, list, onDelete }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { categories, wallets } = list;
  const close = () => onChange(null);

  // The form calls this with the transaction the API returned (new or updated).
  function handleSaved(saved) {
    toast.success(dialog.transaction ? t('transactions.updated') : t('transactions.added'));
    close();
    list.showSaved(saved);
  }

  return (
    <AnimatePresence>
      {dialog?.kind === 'detail' && (
        <TransactionDrawer
          key="detail"
          transaction={dialog.transaction}
          onEdit={(transaction) => onChange({ kind: 'form', transaction })}
          onDelete={onDelete}
          onClose={close}
        />
      )}
      {dialog?.kind === 'form' && (
        <TransactionFormDialog
          key="form"
          transaction={dialog.transaction}
          categories={categories}
          wallets={wallets}
          onSaved={handleSaved}
          onClose={close}
          onDelete={onDelete}
        />
      )}
      {/* The list loads again behind the import, which stays open with its result until the user closes it */}
      {dialog?.kind === 'import' && <ImportDialog key="import" categories={categories} onImported={list.reload} onClose={close} />}
    </AnimatePresence>
  );
}
