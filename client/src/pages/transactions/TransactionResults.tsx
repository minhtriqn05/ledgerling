import { useTranslation } from 'react-i18next';
import { useDeleteWithUndo } from '../../hooks/useDeleteWithUndo.ts';
import { useAppOutlet } from '../../components/AppLayout/appOutlet.ts';
import Changing from '../../components/Changing/Changing.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import Pager from '../../components/Pager/Pager.tsx';
import NoTransactions from './NoTransactions.tsx';
import TransactionList from './TransactionList.tsx';
import type { Selection } from './useSelection.ts';
import type { TransactionsList } from './useTransactions.ts';

// What the filters give, in one of four states: loading, error, empty or the list with its pager.
// list: what useTransactions() gives, selection: what useSelection() gives.
export default function TransactionResults({ list, selection }: { list: TransactionsList; selection: Selection }) {
  const { t } = useTranslation();
  const { openEntry, openDetails } = useAppOutlet();
  const remove = useDeleteWithUndo();
  const { filters, shown, change, follow } = list;

  if (list.loading) return <LoadingState skeleton="rows" count={10} height="64px">{t('transactions.loading')}</LoadingState>;
  if (list.error) return <ErrorState message={list.error} onRetry={list.reload} />;
  if (list.rows.length === 0) {
    return <NoTransactions filters={filters} onClearFilters={list.clearFilters} onAdd={() => openEntry({ onShow: follow })} />;
  }

  return (
    <Changing busy={list.changing}>
      <TransactionList
        transactions={list.rows}
        month={shown.month}
        sort={shown.sort}
        days={list.meta.days}
        categories={list.categories.data ?? undefined}
        onOpen={(transaction) => openDetails(transaction, follow)}
        onEdit={(transaction) => openEntry({ transaction, onShow: follow })}
        onDelete={remove}
        onTagClick={(tag) => change({ tag })}
        selectedIds={selection.ids}
        selecting={selection.active}
        onToggle={selection.toggle}
      />
      {/* The page that was asked for, so a second click on "Next" goes one further */}
      <Pager meta={{ ...list.meta, page: filters.page }} onPage={(page) => change({ page })} />
    </Changing>
  );
}
