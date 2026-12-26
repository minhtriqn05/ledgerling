import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Debt } from '../../api/types.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import Button from '../../components/Button/Button.tsx';
import CardGrid from '../../components/CardGrid/CardGrid.tsx';
import EmptyState from '../../components/EmptyState/EmptyState.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import CountedLabel from '../../components/SegmentedControl/CountedLabel.tsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.tsx';
import DebtCard from './DebtCard.tsx';
import styles from './DebtList.module.css';
import type { useDebts } from './useDebts.ts';

// What the list shows, kept in the address (?show=settled), so a link or F5 keeps it
const FILTERS = ['open', 'settled', 'all'];

const debtsOf = (filter: string, debts: Debt[]) => (filter === 'all' ? debts : debts.filter((debt) => debt.status === filter));

const CARD_WIDTH = '280px';

interface DebtCardsProps {
  debts: Debt[];
  filter: string;
  onOpen: Dialogs['open'];
}

// The cards of the chosen filter
function DebtCards({ debts, filter, onOpen }: DebtCardsProps) {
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
// debts: what useAnswer gives. onOpen(name, what) opens one of the dialogs of the page (DebtDialogs.tsx).
export default function DebtList({ debts, onOpen }: { debts: ReturnType<typeof useDebts>['debts']; onOpen: Dialogs['open'] }) {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  // What FILTERS includes is a text, so the second reading is one too
  const filter = FILTERS.includes(searchParams.get('show') ?? '') ? searchParams.get('show')! : 'open';

  function changeFilter(value: string) {
    setSearchParams(value === 'open' ? {} : { show: value }, { replace: true });
  }

  if (debts.error) return <ErrorState message={debts.error} onRetry={debts.reload} />;

  if (debts.data?.length === 0) {
    return (
      <EmptyState title={t('debts.emptyTitle')} text={t('debts.emptyText')}>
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
