import { useTranslation } from 'react-i18next';
import { allGoals } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { useDialogs } from '../../hooks/useDialogs.ts';
import Button from '../../components/Button/Button.tsx';
import { lazyDialogs } from '../../components/Dialog/lazyDialogs.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import PageSection from '../../components/PageSection/PageSection.tsx';
import GoalCards from '../goals/GoalCards.tsx';
import CardNote from './CardNote.tsx';
import ViewAllButton from './ViewAllButton.tsx';

const GoalDialogs = lazyDialogs(() => import('../goals/GoalDialogs.tsx'));

// How many goals the Dashboard shows. The API sorts them: not completed first, nearest deadline first.
const MAX_GOALS = 6;

// "Saving up": the savings goals, with everything that can be done with them
export default function OpenGoals() {
  const { t } = useTranslation();
  const dialogs = useDialogs();
  const { open } = dialogs;
  const { data: goals, loading, error, reload } = useAnswer(allGoals);

  function renderGoals() {
    if (error) return <CardNote text={t('dashboard.goalsFailed')} onRetry={reload} />;
    if (loading || !goals) return <LoadingState skeleton="cards" minWidth="330px" height="300px">{t('goals.loading')}</LoadingState>;
    if (goals.length > 0) return <GoalCards goals={goals.slice(0, MAX_GOALS)} onOpen={open} slides />;
    return (
      <CardNote text={t('dashboard.goalsInvite')}>
        <Button needsNetwork size="sm" icon="plus" onClick={() => open('form', { goal: null })}>
          {t('dashboard.createGoal')}
        </Button>
      </CardNote>
    );
  }

  return (
    <PageSection title={t('dashboard.savingsGoals')} actions={<ViewAllButton to="/savings">{t('dashboard.seeGoals')}</ViewAllButton>}>
      {renderGoals()}
      <GoalDialogs dialogs={dialogs} />
    </PageSection>
  );
}
