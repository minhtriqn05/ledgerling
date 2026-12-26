import { useTranslation } from 'react-i18next';
import { bulkDeleteTransactions } from '../../api/transactions.js';
import { takeTransactions } from '../../data/transactions.js';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.jsx';

// "Are you sure?" before the ticked transactions are deleted. There is no Undo for this one, so it asks first.
// ids: the ids of the ticked rows. onDeleted(count) runs after the API said OK.
export default function BulkDeleteDialog({ ids, onDeleted, onClose }) {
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
