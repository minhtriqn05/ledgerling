import { useTranslation } from 'react-i18next';
import OpenDialogs from '../../components/Dialog/OpenDialogs.jsx';
import BulkCategoryDialog from './BulkCategoryDialog.jsx';
import BulkDeleteDialog from './BulkDeleteDialog.jsx';
import ImportDialog from './ImportDialog.jsx';
import TransactionDrawer from './TransactionDrawer.jsx';
import TransactionFormDialog from './TransactionFormDialog.jsx';

// The dialogs of the Transactions page: detail { transaction } (the drawer), form { transaction } (null for a new one),
// import, and bulkDelete { ids } and bulkCategory { ids } for the ticked rows. list: what useTransactions() gives.
// onDelete(transaction) deletes one, onMoved() runs when the ticked rows are in their new category.
export default function TransactionDialogs({ dialogs, list, onDelete, onMoved }) {
  const { t } = useTranslation();
  const { categories, wallets, follow } = list;

  const deleteAndClose = (close) => (transaction) => {
    close();
    onDelete(transaction);
  };

  function movedMessage({ updated, category: { name } }) {
    return updated === 0 ? t('transactions.alreadyIn', { name }) : t('transactions.bulkMoved', { count: updated, name });
  }

  return (
    <OpenDialogs
      dialogs={dialogs}
      detail={({ transaction }, close) => (
        <TransactionDrawer
          transaction={transaction}
          onEdit={() => {
            close();
            dialogs.open('form', { transaction });
          }}
          onDelete={deleteAndClose(close)}
          onClose={close}
        />
      )}
      form={({ transaction }, close, done) => (
        <TransactionFormDialog
          transaction={transaction}
          categories={categories}
          wallets={wallets.data ?? []}
          onShow={follow}
          onSaved={() => done(t(transaction ? 'transactions.updated' : 'transactions.added'))}
          onClose={close}
          onDelete={deleteAndClose(close)}
        />
      )}
      import={(_what, close) => <ImportDialog categories={categories} onClose={close} />}
      bulkDelete={({ ids }, close, done) => (
        <BulkDeleteDialog ids={ids} onDeleted={(count) => done(t('transactions.bulkDeleted', { count }))} onClose={close} />
      )}
      bulkCategory={({ ids }, close, done) => (
        <BulkCategoryDialog
          ids={ids}
          categories={categories}
          onChanged={(answer) => {
            done(movedMessage(answer));
            onMoved();
          }}
          onClose={close}
        />
      )}
    />
  );
}
