import { useTranslation } from 'react-i18next';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import Button from '../../components/Button/Button.tsx';
import EmptyState from '../../components/EmptyState/EmptyState.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import PageSection from '../../components/PageSection/PageSection.tsx';
import GoalCards from './GoalCards.tsx';
import type { useGoals } from './useGoals.ts';

// "Your goals", in one of four states: loading, error, empty or the cards.
// goals: what useAnswer gives. onOpen(name, what) opens one of the dialogs of the page (GoalDialogs.tsx).
export default function GoalList({ goals, onOpen }: { goals: ReturnType<typeof useGoals>['goals']; onOpen: Dialogs['open'] }) {
  const { t } = useTranslation();
  const ready = !goals.loading && !goals.error;
  const openNew = () => onOpen('form', { goal: null });

  function renderGoals() {
    if (goals.loading) return <LoadingState skeleton="cards" minWidth="330px" height="300px">{t('goals.loading')}</LoadingState>;
    if (goals.error) return <ErrorState message={goals.error} onRetry={goals.reload} />;
    // Neither loading nor failed: the goals are there
    if (goals.data!.length > 0) return <GoalCards goals={goals.data!} onOpen={onOpen} />;
    return (
      <EmptyState object="piggy" title={t('goals.emptyTitle')} text={t('goals.emptyText')}>
        <Button needsNetwork onClick={openNew}>
          {t('goals.first')}
        </Button>
      </EmptyState>
    );
  }

  return (
    <PageSection
      title={t('goals.yours')}
      text={t('goals.scenesText')}
      actions={
        <Button needsNetwork size="sm" icon="plus" disabled={!ready} onClick={openNew}>
          {t('goals.new')}
        </Button>
      }
    >
      {renderGoals()}
    </PageSection>
  );
}
