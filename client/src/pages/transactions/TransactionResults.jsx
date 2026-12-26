import { useTranslation } from 'react-i18next';
import Changing from '../../components/Changing/Changing.jsx';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import Pager from '../../components/Pager/Pager.jsx';
import NoTransactions from './NoTransactions.jsx';
import TransactionList from './TransactionList.jsx';

// What the filters give, in one of four states: loading, error, empty or the list with its pager.
// list: what useTransactions() gives, selection: what useSelection() gives.
export default function TransactionResults({ list, selection, onOpen, onEdit, onDelete, onAdd }) {
  const { t } = useTranslation();
  const { filters, change } = list;

  if (list.loading) return <LoadingState skeleton="rows" head count={10}>{t('transactions.loading')}</LoadingState>;
  if (list.error) return <ErrorState message={list.error} onRetry={list.reload} />;
  if (list.rows.length === 0) return <NoTransactions filters={filters} onClearSearch={() => change({ q: '' })} onAdd={onAdd} />;

  return (
    <Changing busy={list.changing}>
      <TransactionList
        transactions={list.rows}
        onOpen={onOpen}
        onEdit={onEdit}
        onDelete={onDelete}
        onTagClick={(tag) => change({ tag })}
        selectedIds={selection.ids}
        onToggle={selection.toggle}
        onToggleAll={selection.toggleAll}
      />
      {/* The page that was asked for, so a second click on "Next" goes one further */}
      <Pager meta={{ ...list.meta, page: filters.page }} onPage={(page) => change({ page })} />
    </Changing>
  );
}
