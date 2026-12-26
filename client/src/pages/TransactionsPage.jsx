import { useBreadcrumbDetail } from '../context/BreadcrumbContext.jsx';
import { useDialogs } from '../hooks/useDialogs.js';
import Card from '../components/Card/Card.jsx';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.jsx';
import Page from '../components/Page/Page.jsx';
import BulkBar from './transactions/BulkBar.jsx';
import FilterBar from './transactions/FilterBar.jsx';
import TransactionResults from './transactions/TransactionResults.jsx';
import TransactionsHeader from './transactions/TransactionsHeader.jsx';
import { useDeleteWithUndo } from './transactions/useDeleteWithUndo.js';
import { useSelection } from './transactions/useSelection.js';
import { useTransactions } from './transactions/useTransactions.js';

const TransactionDialogs = lazyDialogs(() => import('./transactions/TransactionDialogs.jsx'));

// The hero with the month picker and the three totals of the month, then a card with the search box, the filters,
// the list and the pager.
export default function TransactionsPage() {
  const list = useTransactions();
  const selection = useSelection(list.rows, list.shown);
  const remove = useDeleteWithUndo();
  const dialogs = useDialogs();
  const { open, close } = dialogs;
  const openForm = (transaction) => open('form', { transaction });
  const openNew = () => openForm(null);
  const openBulk = (name) => open(name, { ids: [...selection.ids] });
  // While the drawer is open the breadcrumb ends with "Transaction details"; its "Transactions" item closes the drawer
  const drawer = dialogs.list.find(({ name }) => name === 'detail');
  // drawer?.id: the React Compiler reads it while the page is drawn, also without a drawer (scripts/reactPlugins.js)
  useBreadcrumbDetail(drawer ? 'breadcrumb.transactionDetails' : null, () => close(drawer?.id));

  return (
    <Page tight>
      <TransactionsHeader list={list} onImport={() => open('import')} onAdd={openNew} />

      <Card>
        <FilterBar list={list} />
        {selection.ids.size > 0 && (
          <BulkBar
            count={selection.ids.size}
            onChangeCategory={() => openBulk('bulkCategory')}
            onDelete={() => openBulk('bulkDelete')}
            onClear={selection.clear}
          />
        )}
        <TransactionResults
          list={list}
          selection={selection}
          onOpen={(transaction) => open('detail', { transaction })}
          onEdit={openForm}
          onDelete={remove}
          onAdd={openNew}
        />
      </Card>

      <TransactionDialogs dialogs={dialogs} list={list} onDelete={remove} onMoved={selection.clear} />
    </Page>
  );
}
