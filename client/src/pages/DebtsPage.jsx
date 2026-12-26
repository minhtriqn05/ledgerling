import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { getDebts } from '../api/debts.js';
import { getWallets } from '../api/wallets.js';
import { getCategories } from '../api/categories.js';
import { useToast } from '../context/ToastContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { useLiveRefresh } from '../hooks/useLiveRefresh.js';
import { formatVnd } from '../utils/format.js';
import { debtTotals } from '../utils/debts.js';
import PageHeader from '../components/PageHeader/PageHeader.jsx';
import { HeroStat, HeroStats } from '../components/PageHeader/HeroStat.jsx';
import SegmentedControl from '../components/SegmentedControl/SegmentedControl.jsx';
import Button from '../components/Button/Button.jsx';
import EmptyState from '../components/EmptyState/EmptyState.jsx';
import LoadingState from '../components/LoadingState/LoadingState.jsx';
import ErrorState from '../components/ErrorState/ErrorState.jsx';
import Reveal from '../components/Motion/Reveal.jsx';
import DebtCard from './debts/DebtCard.jsx';
import DebtFormDialog from './debts/DebtFormDialog.jsx';
import PaymentDialog from './debts/PaymentDialog.jsx';
import DebtHistoryDialog from './debts/DebtHistoryDialog.jsx';
import DeleteDebtDialog from './debts/DeleteDebtDialog.jsx';
import styles from './DebtsPage.module.css';

// What the list shows, kept in the address (?show=settled), so a link or F5 keeps it
const FILTERS = ['open', 'settled', 'all'];

// Debts ("Vay nợ"): money borrowed (Đi vay) and lent (Cho vay). The hero shows what is still to pay back and to collect;
// the cards below, open debts first, each with its button to pay back or collect. A new debt is made here; a payment
// can also be made in Transactions, with a Trả nợ (expense) or Thu nợ (income) category.
export default function DebtsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = FILTERS.includes(searchParams.get('show')) ? searchParams.get('show') : 'open';
  const debts = useLoad(getDebts, []);
  const wallets = useLoad(getWallets, []);
  const categories = useLoad(getCategories, []);
  // The open dialog: null, { form: debt, kind } (debt = null for a new one), { pay: debt }, { history: debt } or { delete: debt }
  const [dialog, setDialog] = useState(null);

  // A payment in Transactions or a change on another device changes the numbers: they change in place
  function refreshAll() {
    debts.refresh();
    wallets.refresh();
  }
  useLiveRefresh(['debts', 'transactions', 'wallets'], refreshAll);
  useLiveRefresh('categories', categories.refresh);

  const list = debts.data ?? [];
  const ready = !debts.loading && !debts.error;
  const totals = debtTotals(list);
  const count = (status) => (status === 'all' ? list.length : list.filter((debt) => debt.status === status).length);
  const visible = filter === 'all' ? list : list.filter((debt) => debt.status === filter);

  const filterOptions = FILTERS.map((value) => ({
    value,
    label: ready ? `${t(`debts.filter.${value}`)} · ${count(value)}` : t(`debts.filter.${value}`),
  }));

  function changeFilter(value) {
    setSearchParams(value === 'open' ? {} : { show: value }, { replace: true });
  }

  function closeAndRefresh(message) {
    toast.success(message);
    setDialog(null);
    refreshAll();
  }

  function handleFormSaved() {
    closeAndRefresh(dialog.form ? t('debts.updated') : t('debts.added'));
  }

  function handlePaid() {
    closeAndRefresh(t(dialog.pay.kind === 'borrow' ? 'debts.repaid' : 'debts.collectedDone'));
  }

  function handleDeleted() {
    closeAndRefresh(t('debts.deleted'));
  }

  function renderContent() {
    if (debts.loading) return <LoadingState skeleton="cards">{t('debts.loading')}</LoadingState>;
    if (debts.error) return <ErrorState message={debts.error} onRetry={debts.reload} />;

    if (list.length === 0) {
      return (
        <EmptyState icon="debt" title={t('debts.emptyTitle')} text={t('debts.emptyText')}>
          <Button needsNetwork icon="plus" onClick={() => setDialog({ form: null, kind: 'borrow' })}>
            {t('debts.newBorrow')}
          </Button>
        </EmptyState>
      );
    }

    return (
      <>
        <div className={styles.toolbar}>
          <SegmentedControl label={t('debts.filter.label')} options={filterOptions} value={filter} onChange={changeFilter} />
        </div>
        {visible.length === 0 ? (
          <p className={styles.none}>{t(`debts.filter.none.${filter}`)}</p>
        ) : (
          <ul className={styles.grid}>
            {visible.map((debt, index) => (
              <Reveal as="li" key={debt._id} index={index}>
                <DebtCard
                  debt={debt}
                  onPay={(d) => setDialog({ pay: d })}
                  onHistory={(d) => setDialog({ history: d })}
                  onEdit={(d) => setDialog({ form: d, kind: d.kind })}
                  onDelete={(d) => setDialog({ delete: d })}
                />
              </Reveal>
            ))}
          </ul>
        )}
      </>
    );
  }

  return (
    <div className={styles.page}>
      <PageHeader
        icon="debt"
        title={t('nav.debts')}
        subtitle={t('debts.subtitle')}
        stats={
          ready ? (
            <HeroStats label={t('nav.debts')}>
              <HeroStat tone="expense" icon="arrowUpRight" label={t('debts.payable')} value={formatVnd(totals.payable)} testId="debts-payable" />
              <HeroStat tone="income" icon="arrowDownLeft" label={t('debts.receivable')} value={formatVnd(totals.receivable)} testId="debts-receivable" />
            </HeroStats>
          ) : null
        }
      >
        <Button needsNetwork variant="secondary" icon="plus" disabled={!ready} onClick={() => setDialog({ form: null, kind: 'lend' })}>
          {t('debts.newLend')}
        </Button>
        <Button needsNetwork icon="plus" disabled={!ready} onClick={() => setDialog({ form: null, kind: 'borrow' })}>
          {t('debts.newBorrow')}
        </Button>
      </PageHeader>

      {renderContent()}

      <AnimatePresence>
        {dialog && 'form' in dialog && (
          <DebtFormDialog
            key="form"
            debt={dialog.form}
            kind={dialog.kind}
            wallets={wallets.data ?? []}
            categories={categories.data ?? []}
            onSaved={handleFormSaved}
            onClose={() => setDialog(null)}
          />
        )}
        {dialog?.pay && (
          <PaymentDialog
            key="pay"
            debt={dialog.pay}
            wallets={wallets.data ?? []}
            categories={categories.data}
            categoriesFailed={Boolean(categories.error)}
            onReloadCategories={categories.reload}
            onSaved={handlePaid}
            onClose={() => setDialog(null)}
          />
        )}
        {dialog?.history && (
          <DebtHistoryDialog key="history" debt={dialog.history} onChanged={refreshAll} onClose={() => setDialog(null)} />
        )}
        {dialog?.delete && (
          <DeleteDebtDialog key="delete" debt={dialog.delete} onDeleted={handleDeleted} onClose={() => setDialog(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}
