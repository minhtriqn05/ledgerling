import { useTranslation } from 'react-i18next';
import { bulkDeleteTransactions } from '../../api/transactions.ts';
import { takeTransactions } from '../../data/transactions.ts';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.tsx';

// "Are you sure?" before the ticked transactions are deleted. There is no Undo for this one, so it asks first.
// ids: the ids of the ticked rows. onDeleted(count) runs after the API said OK.
interface BulkDeleteDialogProps {
  ids: string[];
  onDeleted: (count: number) => void;
  onClose: () => void;
}

export default function BulkDeleteDialog({ ids, onDeleted, onClose }: BulkDeleteDialogProps) {
  const { t } = useTranslation();
  return (
    <ConfirmDialog
      title={t('transactions.bulkDeleteQuestion', { count: ids.length })}
      text={t('transactions.bulkDeleteText', { count: ids.length })}
      action={() => bulkDeleteTransactions(ids)}
      show={() => takeTransactions(ids)}
      onDone={({ deleted }) => onDeleted(deleted)}
      onClose={onClose}
    />
  );
}
