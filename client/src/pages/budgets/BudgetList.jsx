import { useTranslation } from 'react-i18next';
import { formatMonth } from '../../utils/vnDate.js';
import Button from '../../components/Button/Button.jsx';
import CardGrid from '../../components/CardGrid/CardGrid.jsx';
import Changing from '../../components/Changing/Changing.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import BudgetCard from './BudgetCard.jsx';

const CARD_WIDTH = '300px';

// The budgets of the month, in one of four states: loading, error, empty or the cards. budgets: what useBudgets gives.
export default function BudgetList({ budgets, onAdd, onEdit, onDelete }) {
  const { t } = useTranslation();
  const { copying } = budgets;

  if (budgets.loading) return <LoadingState skeleton="cards" minWidth={CARD_WIDTH} height="190px">{t('budgets.loading')}</LoadingState>;
  if (budgets.error) return <ErrorState message={budgets.error} onRetry={budgets.reload} />;

  if (budgets.list.length === 0) {
    return (
      <EmptyState icon="gauge" title={t('budgets.noneInMonth', { month: formatMonth(budgets.shown) })} text={t('budgets.emptyText')}>
        <Button needsNetwork icon="plus" onClick={onAdd} disabled={copying}>
          {t('budgets.add')}
        </Button>
        <Button needsNetwork variant="secondary" onClick={budgets.copyLastMonth} disabled={copying}>
          {copying ? t('budgets.copying') : t('budgets.copyFromLast')}
        </Button>
      </EmptyState>
    );
  }

  return (
    <Changing busy={budgets.changing}>
      <CardGrid items={budgets.list} minWidth={CARD_WIDTH}>
        {(budget) => <BudgetCard budget={budget} onEdit={onEdit} onDelete={onDelete} />}
      </CardGrid>
    </Changing>
  );
}
