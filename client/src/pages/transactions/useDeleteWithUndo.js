import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../api/axios.js';
import { deleteTransaction } from '../../api/transactions.js';
import { useToast } from '../../context/ToastContext.jsx';
import { UNDO_MS, useUndoDelete } from '../../hooks/useUndoDelete.js';

// Delete with Undo: the row disappears at once, the API is called 5 seconds later unless Undo was clicked
// (and at once when the page is left). See hooks/useUndoDelete.js.
// hiddenIds: the transactions that wait for their time. onDeleted(id) runs after the API said OK.
export function useDeleteWithUndo(onDeleted) {
  const { t } = useTranslation();
  const toast = useToast();
  const { hiddenIds, remove, undo } = useUndoDelete(deleteTransaction, {
    onDone: onDeleted,
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  function removeWithToast(id) {
    remove(id);
    toast.success(t('transactions.deleted'), {
      duration: UNDO_MS,
      action: { label: t('transactions.undo'), onClick: () => undo(id) },
    });
  }

  return { hiddenIds, remove: removeWithToast };
}
