import { useTranslation } from 'react-i18next';
import OpenDialogs from '../../components/Dialog/OpenDialogs.tsx';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import BulkCategoryDialog, { type Moved } from './BulkCategoryDialog.tsx';
import BulkDeleteDialog from './BulkDeleteDialog.tsx';
import FilterSheet from './FilterSheet.tsx';
import ImportDialog from './ImportDialog.tsx';
import type { TransactionsList } from './useTransactions.ts';

interface TransactionDialogsProps {
  dialogs: Dialogs;
  list: TransactionsList;
  onDone: () => void;
}

// The dialogs of the Transactions page: filters, import, and bulkDelete { ids } and bulkCategory { ids } for the chosen rows. Writing
// one down and its details belong to the layout (components/AppLayout).
// list: what useTransactions() gives. onDone() runs when something was done with the chosen rows.
export default function TransactionDialogs({ dialogs, list, onDone }: TransactionDialogsProps) {
  const { t } = useTranslation();
  const { categories } = list;

  function movedMessage({ updated, category: { name } }: Moved) {
    return updated === 0 ? t('transactions.alreadyIn', { name }) : t('transactions.bulkMoved', { count: updated, name });
  }

  return (
    <OpenDialogs
      dialogs={dialogs}
      filters={(_what, close) => <FilterSheet list={list} onClose={close} />}
      import={(_what, close) => <ImportDialog categories={categories} onClose={close} />}
      bulkDelete={({ ids }: { ids: string[] }, close, done) => (
        <BulkDeleteDialog
          ids={ids}
          onDeleted={(count) => {
            done(t('transactions.bulkDeleted', { count }));
            onDone();
          }}
          onClose={close}
        />
      )}
      bulkCategory={({ ids }: { ids: string[] }, close, done) => (
        <BulkCategoryDialog
          ids={ids}
          categories={categories}
          onChanged={(answer) => {
            done(movedMessage(answer));
            onDone();
          }}
          onClose={close}
        />
      )}
    />
  );
}
