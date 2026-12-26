import { useTranslation } from 'react-i18next';
import { formatMonth } from '../../utils/vnDate.js';
import Button from '../../components/Button/Button.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import { isNarrowed } from './transactionFilters.js';

// An empty list: the search found nothing, the filters fit nothing, or the month has no transactions yet.
export default function NoTransactions({ filters, onClearSearch, onAdd }) {
  const { t } = useTranslation();
  const { q, month } = filters;

  if (q) {
    return (
      <EmptyState icon="search" title={t('transactions.noMatch', { q })} text={t('transactions.noMatchText')}>
        <Button variant="secondary" onClick={onClearSearch}>
          {t('transactions.clearSearch')}
        </Button>
      </EmptyState>
    );
  }

  const narrowed = isNarrowed(filters);
  return (
    <EmptyState
      icon="transactions"
      title={narrowed ? t('transactions.noMatchFilters') : t('transactions.noneInMonth', { month: formatMonth(month) })}
      text={narrowed ? t('transactions.noMatchFiltersText') : t('transactions.emptyText')}
    >
      <Button needsNetwork icon="plus" onClick={onAdd}>
        {t('transactions.add')}
      </Button>
    </EmptyState>
  );
}
