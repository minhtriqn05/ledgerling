import { AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../context/ToastContext.jsx';
import BulkCategoryDialog from './BulkCategoryDialog.jsx';
import BulkDeleteDialog from './BulkDeleteDialog.jsx';

// The dialogs that the bulk bar opens for the ticked rows. dialog: the open one (see TransactionsPage).
// list: what useTransactions() gives, selection: what useSelection() gives.
export default function BulkDialogs({ dialog, onClose, list, selection }) {
  const { t } = useTranslation();
  const toast = useToast();
  const ids = [...selection.ids];

  // A bulk action finished: unselect, close the dialog and load the list (and the totals) again
  function finish(message) {
    toast.success(message);
    onClose();
    selection.clear();
    list.reload();
  }

  function handleMoved({ updated, category: { name } }) {
    finish(updated === 0 ? t('transactions.alreadyIn', { name }) : t('transactions.bulkMoved', { count: updated, name }));
  }

  return (
    <AnimatePresence>
      {dialog?.kind === 'bulk-delete' && (
        <BulkDeleteDialog
          key="bulk-delete"
          ids={ids}
          onDeleted={(count) => finish(t('transactions.bulkDeleted', { count }))}
          onClose={onClose}
        />
      )}
      {dialog?.kind === 'bulk-category' && (
        <BulkCategoryDialog key="bulk-category" ids={ids} categories={list.categories} onChanged={handleMoved} onClose={onClose} />
      )}
    </AnimatePresence>
  );
}
