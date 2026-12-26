import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { allGoals } from '../../data/queries.js';
import { useAnswer } from '../../data/useAnswer.js';
import { formatDate, formatPercent, formatVnd } from '../../utils/format.js';
import { daysUntil, formatDaysLeft } from '../../utils/goals.js';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.jsx';
import Button from '../../components/Button/Button.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import Icon from '../../components/Icon.jsx';
import Skeleton from '../../components/Skeleton/Skeleton.jsx';
import CardNote from './CardNote.jsx';
import ProgressItem from './ProgressItem.jsx';
import ViewAllButton from './ViewAllButton.jsx';
import styles from './SavingsGoals.module.css';

// How many goals the card shows
const MAX_GOALS = 2;

// What is set aside of the target, a progress bar in the color of the goal, and its deadline with the days left. Only the API
// works out the share that is reached, so its place is empty while the goal is being saved.
function GoalItem({ goal }) {
  const { t } = useTranslation();
  const { name, deadline, saving } = goal;
  const progress = saving ? 0 : goal.progress;

  return (
    <ProgressItem
      className={styles.goal}
      style={{ '--tone': goal.color }}
      mark={<i className={styles.dot} aria-hidden="true" />}
      name={name}
      aside={saving ? <Skeleton width="3em" /> : <span className={styles.percent}>{formatPercent(progress)}</span>}
      percent={progress}
      percentText={saving ? undefined : t('goals.percentSaved', { percent: progress })}
      aria-busy={saving}
    >
      <span>
        {formatVnd(goal.savedAmount)} / {formatVnd(goal.targetAmount)}
      </span>
      <span>{deadline ? `${formatDate(deadline)} · ${formatDaysLeft(daysUntil(deadline))}` : t('dashboard.noDeadline')}</span>
    </ProgressItem>
  );
}

// "Savings" card: the 2 savings goals that are not completed yet and are due first.
// The API already sorts the goals that way (not completed first, nearest deadline first, goals without a deadline after them).
// The card has five states: loading, error, no goals yet, all completed, or the goals.
export default function SavingsGoals() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: goals, loading, error } = useAnswer(allGoals);

  function renderBody() {
    if (loading) return <LoadingState skeleton="rows" count={2} height="74px">{t('goals.loading')}</LoadingState>;
    if (error) return <CardNote text={t('dashboard.goalsFailed')} />;

    if (goals.length === 0) {
      return (
        <CardNote text={t('dashboard.goalsInvite')}>
          <Button needsNetwork icon="plus" onClick={() => navigate('/savings')}>
            {t('dashboard.createGoal')}
          </Button>
        </CardNote>
      );
    }

    const openGoals = goals.filter((goal) => !goal.completed).slice(0, MAX_GOALS);
    if (openGoals.length === 0) {
      return (
        <p className={styles.allDone}>
          <Icon name="check" size={18} />
          <span>{t('dashboard.goalsDone')}</span>
        </p>
      );
    }

    return (
      <ul className={styles.list}>
        {openGoals.map((goal) => (
          <GoalItem key={goal._id} goal={goal} />
        ))}
      </ul>
    );
  }

  return (
    <CollapsibleCard
      id="dashboard.savingsGoals"
      icon="piggyBank"
      tone="mint"
      title={t('dashboard.savingsGoals')}
      subtitle={t('dashboard.dueFirst')}
      actions={<ViewAllButton to="/savings" />}
    >
      {renderBody()}
    </CollapsibleCard>
  );
}
