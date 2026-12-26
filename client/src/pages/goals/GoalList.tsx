import { useTranslation } from 'react-i18next';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import Button from '../../components/Button/Button.tsx';
import CardGrid from '../../components/CardGrid/CardGrid.tsx';
import EmptyState from '../../components/EmptyState/EmptyState.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import GoalCard from './GoalCard.tsx';
import type { useGoals } from './useGoals.ts';

const CARD_WIDTH = '280px';

// The savings goals, in one of four states: loading, error, empty or the cards.
// goals: what useAnswer gives. onOpen(name, what) opens one of the dialogs of the page (GoalDialogs.tsx).
export default function GoalList({ goals, onOpen }: { goals: ReturnType<typeof useGoals>['goals']; onOpen: Dialogs['open'] }) {
  const { t } = useTranslation();

  if (goals.loading) return <LoadingState skeleton="cards" minWidth={CARD_WIDTH} height="370px">{t('goals.loading')}</LoadingState>;
  if (goals.error) return <ErrorState message={goals.error} onRetry={goals.reload} />;

  // Neither loading nor failed: the goals are there
  const list = goals.data!;
  if (list.length === 0) {
    return (
      <EmptyState title={t('goals.emptyTitle')} text={t('goals.emptyText')}>
        <Button needsNetwork icon="plus" onClick={() => onOpen('form', { goal: null })}>
          {t('goals.new')}
        </Button>
      </EmptyState>
    );
  }

  return (
    <CardGrid items={list} minWidth={CARD_WIDTH}>
      {(goal) => (
        <GoalCard
          goal={goal}
          onAddMoney={() => onOpen('money', { goal, mode: 'add' })}
          onWithdraw={() => onOpen('money', { goal, mode: 'withdraw' })}
          onHistory={() => onOpen('history', { goal })}
          onEdit={() => onOpen('form', { goal })}
          onDelete={() => onOpen('delete', { goal })}
        />
      )}
    </CardGrid>
  );
}
