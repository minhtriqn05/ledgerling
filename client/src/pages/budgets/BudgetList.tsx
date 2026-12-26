import { useTranslation } from 'react-i18next';
import type { Budget } from '../../api/types.ts';
import { formatMonth } from '../../utils/vnDate.ts';
import Button from '../../components/Button/Button.tsx';
import CardGrid from '../../components/CardGrid/CardGrid.tsx';
import Changing from '../../components/Changing/Changing.tsx';
import EmptyState from '../../components/EmptyState/EmptyState.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import BudgetCard from './BudgetCard.tsx';
import type { useBudgets } from './useBudgets.ts';

const CARD_WIDTH = '300px';

interface BudgetListProps {
  budgets: ReturnType<typeof useBudgets>;
  onAdd: () => void;
  onEdit: (budget: Budget) => void;
  onDelete: (budget: Budget) => void;
}

// The budgets of the month, in one of four states: loading, error, empty or the cards. budgets: what useBudgets gives.
export default function BudgetList({ budgets, onAdd, onEdit, onDelete }: BudgetListProps) {
  const { t } = useTranslation();
  const { copying } = budgets;

  if (budgets.loading) return <LoadingState skeleton="cards" minWidth={CARD_WIDTH} height="190px">{t('budgets.loading')}</LoadingState>;
  if (budgets.error) return <ErrorState message={budgets.error} onRetry={budgets.reload} />;

  if (budgets.list.length === 0) {
    return (
      <EmptyState title={t('budgets.noneInMonth', { month: formatMonth(budgets.shown) })} text={t('budgets.emptyText')}>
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
