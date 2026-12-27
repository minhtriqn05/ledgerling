import { useTranslation } from 'react-i18next';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import { formatVnd } from '../../utils/format.ts';
import Button from '../../components/Button/Button.tsx';
import { HeroStat, HeroStats } from '../../components/PageHeader/HeroStat.tsx';
import PageHeader from '../../components/PageHeader/PageHeader.tsx';
import type { useGoals } from './useGoals.ts';

// The top of the Savings page: how many goals there are, what is saved and wanted for all of them together, and the buttons.
// goals: what useAnswer gives. onOpen(name, what) opens one of the dialogs of the page (GoalDialogs.tsx).
export default function GoalsHeader({ goals, onOpen }: { goals: ReturnType<typeof useGoals>['goals']; onOpen: Dialogs['open'] }) {
  const { t } = useTranslation();
  const ready = !goals.loading && !goals.error;
  const list = goals.data ?? [];
  const completed = list.filter((goal) => goal.completed).length;
  const totalSaved = list.reduce((sum, goal) => sum + goal.savedAmount, 0);
  const totalTarget = list.reduce((sum, goal) => sum + goal.targetAmount, 0);
  // Undefined while they load: the place of the number is kept (HeroStat)
  const total = (amount: number) => (ready ? formatVnd(amount) : undefined);
  const counts = (all: number, done: number) => `${t('goals.count', { count: all })} · ${t('goals.completedCount', { count: done })}`;

  return (
    <PageHeader
      icon="piggyBank"
      title={t('nav.goals')}
      subtitle={ready ? counts(list.length, completed) : undefined}
      subtitleReserve={ready ? undefined : counts(10, 1)}
      stats={
        goals.loading || (ready && list.length > 0) ? (
          <HeroStats label={t('nav.goals')}>
            <HeroStat tone="income" icon="sprout" label={t('goals.totalSaved')} value={total(totalSaved)} />
            <HeroStat icon="piggyBank" label={t('goals.totalTarget')} value={total(totalTarget)} />
          </HeroStats>
        ) : null
      }
    >
      {/* Without a goal there is nothing to set money aside for */}
      {(!ready || list.length > 0) && (
        <Button
          needsNetwork
          variant="secondary"
          icon="piggyBank"
          onClick={() => onOpen('money', { goal: null, mode: 'add' })}
          disabled={!ready}
        >
          {t('goals.addMoneyAny')}
        </Button>
      )}
      <Button needsNetwork icon="plus" onClick={() => onOpen('form', { goal: null })} disabled={!ready}>
        {t('goals.new')}
      </Button>
    </PageHeader>
  );
}
