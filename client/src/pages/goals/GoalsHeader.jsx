import { useTranslation } from 'react-i18next';
import { formatVnd } from '../../utils/format.js';
import Button from '../../components/Button/Button.jsx';
import { HeroStat, HeroStats } from '../../components/PageHeader/HeroStat.jsx';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';

// The top of the Savings page: how many goals there are, what is saved and wanted for all of them together, and the buttons.
// goals: what useLoad gives. onOpen(dialog) opens one of the dialogs of the page (GoalDialogs.jsx).
export default function GoalsHeader({ goals, onOpen }) {
  const { t } = useTranslation();
  const ready = !goals.loading && !goals.error;
  const list = goals.data ?? [];
  const completed = list.filter((goal) => goal.completed).length;
  const totalSaved = list.reduce((sum, goal) => sum + goal.savedAmount, 0);
  const totalTarget = list.reduce((sum, goal) => sum + goal.targetAmount, 0);
  const counts = (all, done) => `${t('goals.count', { count: all })} · ${t('goals.completedCount', { count: done })}`;

  return (
    <PageHeader
      icon="piggyBank"
      title={t('nav.goals')}
      subtitle={ready ? counts(list.length, completed) : undefined}
      subtitleReserve={ready ? undefined : counts(10, 1)}
      stats={
        ready && list.length > 0 ? (
          <HeroStats label={t('nav.goals')}>
            <HeroStat tone="income" icon="sprout" label={t('goals.totalSaved')} value={formatVnd(totalSaved)} />
            <HeroStat icon="piggyBank" label={t('goals.totalTarget')} value={formatVnd(totalTarget)} />
          </HeroStats>
        ) : null
      }
    >
      <Button
        needsNetwork
        variant="secondary"
        icon="piggyBank"
        onClick={() => onOpen({ type: 'money', goal: null, mode: 'add' })}
        disabled={!ready || list.length === 0}
      >
        {t('goals.addMoneyAny')}
      </Button>
      <Button needsNetwork icon="plus" onClick={() => onOpen({ type: 'form', goal: null })} disabled={!ready}>
        {t('goals.new')}
      </Button>
    </PageHeader>
  );
}
