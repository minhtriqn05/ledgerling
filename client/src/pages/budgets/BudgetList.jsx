import { useTranslation } from 'react-i18next';
import { formatMonth } from '../../utils/vnDate.js';
import Button from '../../components/Button/Button.jsx';
import CardGrid from '../../components/CardGrid/CardGrid.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import BudgetCard from './BudgetCard.jsx';
import styles from './BudgetList.module.css';

// The budgets of the month, in one of four states: loading, error, empty or the cards. budgets: what useBudgets gives.
export default function BudgetList({ budgets, onAdd, onEdit }) {
  const { t } = useTranslation();
  const { copying } = budgets;

  if (budgets.loading) return <LoadingState skeleton="cards">{t('budgets.loading')}</LoadingState>;
  if (budgets.error) return <ErrorState message={budgets.error} onRetry={budgets.reload} />;

  if (budgets.list.length === 0) {
    return (
      <EmptyState icon="gauge" title={t('budgets.noneInMonth', { month: formatMonth(budgets.month) })} text={t('budgets.emptyText')}>
        <div className={styles.emptyActions}>
          <Button needsNetwork icon="plus" onClick={onAdd} disabled={copying}>
            {t('budgets.add')}
          </Button>
          <Button needsNetwork variant="secondary" onClick={budgets.copyLastMonth} disabled={copying}>
            {copying ? t('budgets.copying') : t('budgets.copyFromLast')}
          </Button>
        </div>
      </EmptyState>
    );
  }

  return (
    <CardGrid items={budgets.list} minWidth="300px">
      {(budget) => <BudgetCard budget={budget} onEdit={onEdit} onDelete={budgets.remove} />}
    </CardGrid>
  );
}
