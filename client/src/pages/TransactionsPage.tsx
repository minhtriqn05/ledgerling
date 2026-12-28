import { useDialogs } from '../hooks/useDialogs.ts';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.tsx';
import Page from '../components/Page/Page.tsx';
import FileActions from './transactions/FileActions.tsx';
import FilterBar from './transactions/FilterBar.tsx';
import SelectionBar from './transactions/SelectionBar.tsx';
import SpendingAside from './transactions/SpendingAside.tsx';
import TransactionResults from './transactions/TransactionResults.tsx';
import TransactionsHeader from './transactions/TransactionsHeader.tsx';
import { useSelection } from './transactions/useSelection.ts';
import { useTransactions } from './transactions/useTransactions.ts';
import styles from './TransactionsPage.module.css';

const TransactionDialogs = lazyDialogs(() => import('./transactions/TransactionDialogs.tsx'));

// The month and its numbers, then the list with its search and filters. On a wide screen what the month cost the most stands beside it.
export default function TransactionsPage() {
  const list = useTransactions();
  const selection = useSelection(list.rows, list.shown);
  const dialogs = useDialogs();
  const { open } = dialogs;
  const openForChosen = (name: 'bulkCategory' | 'bulkDelete') => open(name, { ids: [...selection.ids] });

  return (
    <Page head={<TransactionsHeader list={list} />}>
      <div className={styles.columns}>
        <div className={styles.book}>
          <FilterBar list={list} selection={selection} onOpenFilters={() => open('filters')} />
          <TransactionResults list={list} selection={selection} />
          {selection.active && (
            <SelectionBar rows={list.rows} selection={selection} onChangeCategory={() => openForChosen('bulkCategory')} onDelete={() => openForChosen('bulkDelete')} />
          )}
        </div>
        <SpendingAside month={list.filters.month}>
          <FileActions filters={list.filters} empty={list.meta.total === 0} onImport={() => open('import')} />
        </SpendingAside>
      </div>
      <TransactionDialogs dialogs={dialogs} list={list} onDone={selection.clear} />
    </Page>
  );
}
