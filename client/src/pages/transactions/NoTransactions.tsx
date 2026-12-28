import { useTranslation } from 'react-i18next';
import { formatMonth } from '../../utils/vnDate.ts';
import Button from '../../components/Button/Button.tsx';
import EmptyState from '../../components/EmptyState/EmptyState.tsx';
import { isNarrowed, type Filters } from './transactionFilters.ts';

interface NoTransactionsProps {
  filters: Filters;
  onClearFilters: () => void;
  onAdd: () => void;
}

// An empty list: nothing fits the search and the filters, or the month has no transactions yet
export default function NoTransactions({ filters, onClearFilters, onAdd }: NoTransactionsProps) {
  const { t } = useTranslation();
  if (isNarrowed(filters)) {
    return (
      <EmptyState object="search" title={t('transactions.noMatch')} text={t('transactions.noMatchText')}>
        <Button variant="secondary" size="sm" onClick={onClearFilters}>
          {t('transactions.clearAll')}
        </Button>
      </EmptyState>
    );
  }
  return (
    <EmptyState object="coin" title={t('transactions.noneInMonth', { month: formatMonth(filters.month) })} text={t('transactions.emptyText')}>
      <Button size="sm" icon="plus" onClick={onAdd}>
        {t('transactions.add')}
      </Button>
    </EmptyState>
  );
}
