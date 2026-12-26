import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Button from '../../components/Button/Button.jsx';
import CardGrid from '../../components/CardGrid/CardGrid.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.jsx';
import DebtCard from './DebtCard.jsx';
import styles from './DebtList.module.css';

// What the list shows, kept in the address (?show=settled), so a link or F5 keeps it
const FILTERS = ['open', 'settled', 'all'];

const debtsOf = (filter, debts) => (filter === 'all' ? debts : debts.filter((debt) => debt.status === filter));

// The debts: loading, error, none yet, or the filter with its cards.
// debts: what useLoad gives. onOpen(dialog) opens one of the dialogs of the page (DebtDialogs.jsx).
export default function DebtList({ debts, onOpen }) {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = FILTERS.includes(searchParams.get('show')) ? searchParams.get('show') : 'open';

  function changeFilter(value) {
    setSearchParams(value === 'open' ? {} : { show: value }, { replace: true });
  }

  if (debts.loading) return <LoadingState skeleton="cards">{t('debts.loading')}</LoadingState>;
  if (debts.error) return <ErrorState message={debts.error} onRetry={debts.reload} />;

  if (debts.data.length === 0) {
    return (
      <EmptyState icon="debt" title={t('debts.emptyTitle')} text={t('debts.emptyText')}>
        <Button needsNetwork icon="plus" onClick={() => onOpen({ type: 'form', debt: null, kind: 'borrow' })}>
          {t('debts.newBorrow')}
        </Button>
      </EmptyState>
    );
  }

  const options = FILTERS.map((value) => ({ value, label: `${t(`debts.filter.${value}`)} · ${debtsOf(value, debts.data).length}` }));
  const visible = debtsOf(filter, debts.data);

  return (
    <>
      <div className={styles.toolbar}>
        <SegmentedControl label={t('debts.filter.label')} options={options} value={filter} onChange={changeFilter} />
      </div>
      {visible.length === 0 ? (
        <p className={styles.none}>{t(`debts.filter.none.${filter}`)}</p>
      ) : (
        <CardGrid items={visible} minWidth="280px">
          {(debt) => (
            <DebtCard
              debt={debt}
              onPay={() => onOpen({ type: 'pay', debt })}
              onHistory={() => onOpen({ type: 'history', debt })}
              onEdit={() => onOpen({ type: 'form', debt, kind: debt.kind })}
              onDelete={() => onOpen({ type: 'delete', debt })}
            />
          )}
        </CardGrid>
      )}
    </>
  );
}
