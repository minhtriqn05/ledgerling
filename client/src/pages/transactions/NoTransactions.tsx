import { useTranslation } from 'react-i18next';
import { formatMonth } from '../../utils/vnDate.ts';
import Button from '../../components/Button/Button.tsx';
import EmptyState from '../../components/EmptyState/EmptyState.tsx';
import { isNarrowed, type Filters } from './transactionFilters.ts';

interface NoTransactionsProps {
  filters: Filters;
  onClearSearch: () => void;
  onSearchAll: () => void; // in every month
  onClearFilters: () => void;
  onAdd: () => void;
}

// An empty list: the search found nothing, the filters fit nothing, or the month has no transactions yet.
export default function NoTransactions({ filters, onClearSearch, onSearchAll, onClearFilters, onAdd }: NoTransactionsProps) {
  const { t } = useTranslation();
  const { q, month, hasRange } = filters;

  if (q) {
    return (
      <EmptyState art="lost" title={t('transactions.noMatch', { q })} text={hasRange ? t('transactions.noMatchText') : t('transactions.noMatchInMonth', { month: formatMonth(month) })}>
        {!hasRange && <Button onClick={onSearchAll}>{t('transactions.searchAllMonths')}</Button>}
        <Button variant="secondary" onClick={onClearSearch}>
          {t('transactions.clearSearch')}
        </Button>
      </EmptyState>
    );
  }

  const narrowed = isNarrowed(filters);
  return (
    <EmptyState
      art={narrowed ? 'lost' : 'rise'}
      title={narrowed ? t('transactions.noMatchFilters') : t('transactions.noneInMonth', { month: formatMonth(month) })}
      text={narrowed ? t('transactions.noMatchFiltersText') : t('transactions.emptyText')}
    >
      {narrowed && (
        <Button variant="secondary" onClick={onClearFilters}>
          {t('transactions.clearFilters')}
        </Button>
      )}
      <Button icon="plus" onClick={onAdd}>
        {t('transactions.add')}
      </Button>
    </EmptyState>
  );
}
