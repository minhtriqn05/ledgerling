import { useTranslation } from 'react-i18next';
import type { Transaction } from '../../api/types.ts';
import OpenDialogs from '../../components/Dialog/OpenDialogs.tsx';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import BulkCategoryDialog, { type Moved } from './BulkCategoryDialog.tsx';
import BulkDeleteDialog from './BulkDeleteDialog.tsx';
import ImportDialog from './ImportDialog.tsx';
import TransactionDrawer from './TransactionDrawer.tsx';
import TransactionFormDialog from './TransactionFormDialog.tsx';
import type { TransactionsList } from './useTransactions.ts';

interface TransactionDialogsProps {
  dialogs: Dialogs;
  list: TransactionsList;
  onDelete: (transaction: Transaction) => void;
  onMoved: () => void;
}

// The dialogs of the Transactions page: detail { transaction } (the drawer), form { transaction } (null for a new one),
// import, and bulkDelete { ids } and bulkCategory { ids } for the ticked rows. list: what useTransactions() gives.
// onDelete(transaction) deletes one, onMoved() runs when the ticked rows are in their new category.
export default function TransactionDialogs({ dialogs, list, onDelete, onMoved }: TransactionDialogsProps) {
  const { t } = useTranslation();
  const { categories, wallets, follow } = list;

  const deleteAndClose = (close: () => void) => (transaction: Transaction) => {
    close();
    onDelete(transaction);
  };

  function savedMessage(isEdit: boolean, waiting?: boolean) {
    if (waiting) return t('outbox.kept');
    return t(isEdit ? 'transactions.updated' : 'transactions.added');
  }

  function movedMessage({ updated, category: { name } }: Moved) {
    return updated === 0 ? t('transactions.alreadyIn', { name }) : t('transactions.bulkMoved', { count: updated, name });
  }

  return (
    <OpenDialogs
      dialogs={dialogs}
      detail={({ transaction }: { transaction: Transaction }, close) => (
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
      form={({ transaction }: { transaction: Transaction | null }, close, done) => (
        <TransactionFormDialog
          transaction={transaction}
          categories={categories}
          wallets={wallets.data ?? []}
          onShow={follow}
          onSaved={({ waiting }) => done(savedMessage(Boolean(transaction), waiting))}
          onClose={close}
          onDelete={deleteAndClose(close)}
        />
      )}
      import={(_what, close) => <ImportDialog categories={categories} onClose={close} />}
      bulkDelete={({ ids }: { ids: string[] }, close, done) => (
        <BulkDeleteDialog ids={ids} onDeleted={(count) => done(t('transactions.bulkDeleted', { count }))} onClose={close} />
      )}
      bulkCategory={({ ids }: { ids: string[] }, close, done) => (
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
