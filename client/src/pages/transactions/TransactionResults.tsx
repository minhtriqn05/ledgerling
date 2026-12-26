import { useTranslation } from 'react-i18next';
import type { Transaction } from '../../api/types.ts';
import Changing from '../../components/Changing/Changing.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import Pager from '../../components/Pager/Pager.tsx';
import NoTransactions from './NoTransactions.tsx';
import TransactionList from './TransactionList.tsx';
import type { RowActions } from './rowActions.ts';
import type { Selection } from './useSelection.ts';
import type { TransactionsList } from './useTransactions.ts';

// Nobody has written down anything before: "every month" is a range that starts here
const FIRST_DAY = '2000-01-01';

interface TransactionResultsProps {
  list: TransactionsList;
  selection: Selection;
  openId?: string;
  onOpen: RowActions['onOpen'];
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
  onAdd: () => void;
}

// What the filters give, in one of four states: loading, error, empty or the list with its pager.
// list: what useTransactions() gives, selection: what useSelection() gives,
// openId: the transaction whose details stand beside the list.
export default function TransactionResults({ list, selection, openId, onOpen, onEdit, onDelete, onAdd }: TransactionResultsProps) {
  const { t } = useTranslation();
  const { filters, change } = list;

  if (list.loading) return <LoadingState skeleton="rows" head count={10}>{t('transactions.loading')}</LoadingState>;
  if (list.error) return <ErrorState message={list.error} onRetry={list.reload} />;
  if (list.rows.length === 0) {
    return (
      <NoTransactions filters={filters} onClearSearch={() => change({ q: '' })} onSearchAll={() => change({ from: FIRST_DAY })} onClearFilters={list.clearFilters} onAdd={onAdd} />
    );
  }

  return (
    <Changing busy={list.changing}>
      <TransactionList
        transactions={list.rows}
        sort={list.shown.sort}
        days={list.meta.days}
        categories={list.categories.data ?? undefined}
        openId={openId}
        onOpen={onOpen}
        onEdit={onEdit}
        onDelete={onDelete}
        onTagClick={(tag) => change({ tag })}
        selectedIds={selection.ids}
        selecting={selection.active}
        onSelecting={(on) => (on ? selection.start() : selection.clear())}
        onToggle={selection.toggle}
        onToggleAll={selection.toggleAll}
      />
      {/* The page that was asked for, so a second click on "Next" goes one further */}
      <Pager meta={{ ...list.meta, page: filters.page }} onPage={(page) => change({ page })} />
    </Changing>
  );
}
