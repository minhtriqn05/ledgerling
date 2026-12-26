import { useTranslation } from 'react-i18next';
import Button from '../../components/Button/Button.jsx';
import CardGrid from '../../components/CardGrid/CardGrid.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import GoalCard from './GoalCard.jsx';

// The savings goals, in one of four states: loading, error, empty or the cards.
// goals: what useLoad gives. onOpen(dialog) opens one of the dialogs of the page (GoalDialogs.jsx).
export default function GoalList({ goals, onOpen }) {
  const { t } = useTranslation();

  if (goals.loading) return <LoadingState skeleton="cards">{t('goals.loading')}</LoadingState>;
  if (goals.error) return <ErrorState message={goals.error} onRetry={goals.reload} />;

  if (goals.data.length === 0) {
    return (
      <EmptyState icon="piggyBank" title={t('goals.emptyTitle')} text={t('goals.emptyText')}>
        <Button needsNetwork icon="plus" onClick={() => onOpen({ type: 'form', goal: null })}>
          {t('goals.new')}
        </Button>
      </EmptyState>
    );
  }

  return (
    <CardGrid items={goals.data} minWidth="280px">
      {(goal) => (
        <GoalCard
          goal={goal}
          onAddMoney={() => onOpen({ type: 'money', goal, mode: 'add' })}
          onWithdraw={() => onOpen({ type: 'money', goal, mode: 'withdraw' })}
          onHistory={() => onOpen({ type: 'history', goal })}
          onEdit={() => onOpen({ type: 'form', goal })}
          onDelete={() => onOpen({ type: 'delete', goal })}
        />
      )}
    </CardGrid>
  );
}
