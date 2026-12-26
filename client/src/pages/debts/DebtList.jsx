import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Button from '../../components/Button/Button.jsx';
import CardGrid from '../../components/CardGrid/CardGrid.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import CountedLabel from '../../components/SegmentedControl/CountedLabel.jsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.jsx';
import DebtCard from './DebtCard.jsx';
import styles from './DebtList.module.css';

// What the list shows, kept in the address (?show=settled), so a link or F5 keeps it
const FILTERS = ['open', 'settled', 'all'];

const debtsOf = (filter, debts) => (filter === 'all' ? debts : debts.filter((debt) => debt.status === filter));

const CARD_WIDTH = '280px';

// The cards of the chosen filter
function DebtCards({ debts, filter, onOpen }) {
  const { t } = useTranslation();
  if (debts.length === 0) return <p className={styles.none}>{t(`debts.filter.none.${filter}`)}</p>;

  return (
    <CardGrid items={debts} minWidth={CARD_WIDTH}>
      {(debt) => (
        <DebtCard
          debt={debt}
          onPay={() => onOpen('pay', { debt })}
          onHistory={() => onOpen('history', { debt })}
          onEdit={() => onOpen('form', { debt, kind: debt.kind })}
          onDelete={() => onOpen('delete', { debt })}
        />
      )}
    </CardGrid>
  );
}

// The debts: error, none yet, or the filter with its cards (which come a moment later when the page is opened).
// debts: what useAnswer gives. onOpen(name, what) opens one of the dialogs of the page (DebtDialogs.jsx).
export default function DebtList({ debts, onOpen }) {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = FILTERS.includes(searchParams.get('show')) ? searchParams.get('show') : 'open';

  function changeFilter(value) {
    setSearchParams(value === 'open' ? {} : { show: value }, { replace: true });
  }

  if (debts.error) return <ErrorState message={debts.error} onRetry={debts.reload} />;

  if (debts.data?.length === 0) {
    return (
      <EmptyState icon="debt" title={t('debts.emptyTitle')} text={t('debts.emptyText')}>
        <Button needsNetwork variant="secondary" icon="plus" onClick={() => onOpen('form', { debt: null, kind: 'lend' })}>
          {t('debts.newLend')}
        </Button>
        <Button needsNetwork icon="plus" onClick={() => onOpen('form', { debt: null, kind: 'borrow' })}>
          {t('debts.newBorrow')}
        </Button>
      </EmptyState>
    );
  }

  const options = FILTERS.map((value) => ({
    value,
    label: <CountedLabel count={debts.data ? debtsOf(value, debts.data).length : undefined}>{t(`debts.filter.${value}`)}</CountedLabel>,
  }));

  return (
    <>
      <div className={styles.toolbar}>
        <SegmentedControl label={t('debts.filter.label')} options={options} value={filter} onChange={changeFilter} />
      </div>
      {debts.data ? (
        <DebtCards debts={debtsOf(filter, debts.data)} filter={filter} onOpen={onOpen} />
      ) : (
        <LoadingState skeleton="cards" minWidth={CARD_WIDTH} height="406px">
          {t('debts.loading')}
        </LoadingState>
      )}
    </>
  );
}
