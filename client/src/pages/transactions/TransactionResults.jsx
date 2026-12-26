import { useTranslation } from 'react-i18next';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import NoTransactions from './NoTransactions.jsx';
import Pager from '../../components/Pager/Pager.jsx';
import TransactionList from './TransactionList.jsx';

// What the filters give, in one of four states: loading, error, empty or the list with its pager.
// list: what useTransactions() gives, selection: what useSelection() gives.
export default function TransactionResults({ list, selection, onOpen, onEdit, onDelete, onAdd }) {
  const { t } = useTranslation();

  if (list.loading) return <LoadingState skeleton="rows">{t('transactions.loading')}</LoadingState>;
  if (list.error) return <ErrorState message={list.error} onRetry={list.retry} />;
  if (list.rows.length === 0) {
    return <NoTransactions filters={list.filters} onClearSearch={list.search.clear} onAdd={onAdd} />;
  }

  return (
    <>
      <TransactionList
        transactions={list.rows}
        onOpen={onOpen}
        onEdit={onEdit}
        onDelete={onDelete}
        onTagClick={(tag) => list.changeFilters({ tag })}
        selectedIds={selection.ids}
        onToggle={selection.toggle}
        onToggleAll={selection.toggleAll}
      />
      <Pager meta={list.meta} onPage={list.changePage} />
    </>
  );
}
