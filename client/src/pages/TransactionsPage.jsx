import { useState } from 'react';
import { useBreadcrumbDetail } from '../context/BreadcrumbContext.jsx';
import Card from '../components/Card/Card.jsx';
import Page from '../components/Page/Page.jsx';
import BulkBar from './transactions/BulkBar.jsx';
import BulkDialogs from './transactions/BulkDialogs.jsx';
import FilterBar from './transactions/FilterBar.jsx';
import TransactionDialogs from './transactions/TransactionDialogs.jsx';
import TransactionResults from './transactions/TransactionResults.jsx';
import TransactionsHeader from './transactions/TransactionsHeader.jsx';
import { useSelection } from './transactions/useSelection.js';
import { useTransactions } from './transactions/useTransactions.js';

// The hero with the month picker and the three totals of the month, then a card with the search box, the filters,
// the list and the pager.
export default function TransactionsPage() {
  const list = useTransactions();
  const selection = useSelection(list.rows);
  // The open dialog: null, { kind: 'detail', transaction } (the drawer), { kind: 'form', transaction }
  // (transaction = null for a new one), { kind: 'import' }, { kind: 'bulk-delete' } or { kind: 'bulk-category' }
  const [dialog, setDialog] = useState(null);
  const closeDialog = () => setDialog(null);
  const openForm = (transaction) => setDialog({ kind: 'form', transaction });
  const openNew = () => openForm(null);
  // While the drawer is open the breadcrumb ends with "Transaction details"; its "Transactions" item closes the drawer
  useBreadcrumbDetail(dialog?.kind === 'detail' ? 'breadcrumb.transactionDetails' : null, closeDialog);

  // The trash button (and the Delete button of the edit dialog): no question, but a few seconds to Undo
  function handleDelete({ _id }) {
    closeDialog();
    selection.untick(_id);
    list.remove(_id);
  }

  return (
    <Page tight>
      <TransactionsHeader list={list} onImport={() => setDialog({ kind: 'import' })} onAdd={openNew} />

      <Card>
        <FilterBar list={list} />
        {list.ready && selection.ids.size > 0 && (
          <BulkBar
            count={selection.ids.size}
            onChangeCategory={() => setDialog({ kind: 'bulk-category' })}
            onDelete={() => setDialog({ kind: 'bulk-delete' })}
            onClear={selection.clear}
          />
        )}
        <TransactionResults
          list={list}
          selection={selection}
          onOpen={(transaction) => setDialog({ kind: 'detail', transaction })}
          onEdit={openForm}
          onDelete={handleDelete}
          onAdd={openNew}
        />
      </Card>

      <TransactionDialogs dialog={dialog} onChange={setDialog} list={list} onDelete={handleDelete} />
      <BulkDialogs dialog={dialog} onClose={closeDialog} list={list} selection={selection} />
    </Page>
  );
}
