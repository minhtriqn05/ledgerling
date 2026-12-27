import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { Transaction } from '../api/types.ts';
import { useBreadcrumbDetail } from '../context/BreadcrumbContext.tsx';
import { useDialogs } from '../hooks/useDialogs.ts';
import { useWiderThan } from '../hooks/useWiderThan.ts';
import { carryOver } from '../utils/carryOver.ts';
import Card from '../components/Card/Card.tsx';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.tsx';
import Page from '../components/Page/Page.tsx';
import BulkBar from './transactions/BulkBar.tsx';
import FilterBar from './transactions/FilterBar.tsx';
import TransactionDetails from './transactions/TransactionDetails.tsx';
import TransactionResults from './transactions/TransactionResults.tsx';
import TransactionsHeader from './transactions/TransactionsHeader.tsx';
import { useDeleteWithUndo } from './transactions/useDeleteWithUndo.ts';
import { useSelection } from './transactions/useSelection.ts';
import { useTransactions } from './transactions/useTransactions.ts';
import styles from './TransactionsPage.module.css';

const TransactionDialogs = lazyDialogs(() => import('./transactions/TransactionDialogs.tsx'));

// Wide enough for the filters, the list and the details beside each other
export const PANES_WIDTH = 1240;

// The month and its three totals, then the list with its search and filters. On a wide screen the filters stand on the left
// of the list, and the details of a row on its right; elsewhere they open in a drawer.
export default function TransactionsPage() {
  const { t } = useTranslation();
  const list = useTransactions();
  const selection = useSelection(list.rows, list.shown);
  const remove = useDeleteWithUndo();
  const dialogs = useDialogs();
  const { open, close } = dialogs;
  const panesRef = useRef<HTMLDivElement>(null);
  const panes = useWiderThan(panesRef, PANES_WIDTH) === true;
  const [chosenId, setChosenId] = useState('');
  // Before somebody chooses, and after the chosen one has left the list, the first one is there: never an empty pane
  const beside = panes ? (list.rows.find(({ _id }) => _id === chosenId) ?? list.rows[0]) : undefined;

  const openForm = (transaction: Transaction | null) => open('form', { transaction });
  const openNew = () => openForm(null);
  // A press takes the amount of the row along to the details; the keyboard does not wait for it
  const openDetails = (transaction: Transaction, amount?: Element | null) =>
    carryOver(amount, '[data-details-amount]', () =>
      flushSync(() => (panes ? setChosenId(transaction._id) : open('detail', { transaction })))
    );
  const openBulk = (name: 'bulkCategory' | 'bulkDelete') => open(name, { ids: [...selection.ids] });
  // While the drawer is open the breadcrumb ends with "Transaction details"; its "Transactions" item closes the drawer
  const drawer = dialogs.list.find(({ name }) => name === 'detail');
  // drawer?.id: the React Compiler reads it while the page is drawn, also without a drawer (scripts/reactPlugins.js)
  // The crumb, and so this close, is only there while a drawer is open
  useBreadcrumbDetail(drawer ? 'breadcrumb.transactionDetails' : null, () => close(drawer?.id as number));

  return (
    <Page tight>
      <TransactionsHeader list={list} onImport={() => open('import')} onAdd={openNew} />

      <div ref={panesRef} className={panes ? styles.panes : undefined}>
        {panes && (
          <Card className={styles.aside} role="search" aria-label={t('transactions.filters')}>
            <FilterBar list={list} pane />
          </Card>
        )}
        <Card className={styles.book}>
          {!panes && <FilterBar list={list} />}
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
            openId={beside?._id}
            onOpen={openDetails}
            onEdit={openForm}
            onDelete={remove}
            onAdd={openNew}
          />
        </Card>
        {beside && (
          <Card className={`${styles.aside} ${styles.details}`} role="region" aria-label={t('transactions.details')}>
            <TransactionDetails transaction={beside} onEdit={openForm} onDelete={remove} />
          </Card>
        )}
      </div>

      <TransactionDialogs dialogs={dialogs} list={list} onDelete={remove} onMoved={selection.clear} />
    </Page>
  );
}
