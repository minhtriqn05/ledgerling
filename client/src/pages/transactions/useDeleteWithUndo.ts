import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../api/client.ts';
import type { Transaction } from '../../api/types.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { UNDO_MS, deleteLater } from '../../outbox/actions.ts';

// Deletes a transaction without a question: a message with "Undo" stays for a few seconds, on every page.
export function useDeleteWithUndo() {
  const { t } = useTranslation();
  const toast = useToast();

  return function remove(transaction: Transaction) {
    const undo = deleteLater(transaction, (error) => toast.error(getErrorMessage(error)));
    toast.success(t('transactions.deleted'), {
      duration: UNDO_MS,
      action: { label: t('transactions.undo'), onClick: undo },
    });
  };
}
