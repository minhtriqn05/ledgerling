import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { Goal } from '../../api/types.ts';
import type { Shown } from '../../data/patch.ts';
import { formatVnd } from '../../utils/format.ts';
import { isNightScene, sceneOf } from '../../utils/goalScenes.ts';
import { lockedWhile } from '../../utils/locked.ts';
import Button from '../../components/Button/Button.tsx';
import FundScene from '../../components/FundScene/FundScene.tsx';
import IconButton from '../../components/IconButton/IconButton.tsx';
import CardTools from '../../components/CardTools/CardTools.tsx';
import NameButton from '../../components/NameButton/NameButton.tsx';
import Skeleton from '../../components/Skeleton/Skeleton.tsx';
import SrOnly from '../../components/SrOnly/SrOnly.tsx';
import styles from './GoalCard.module.css';

interface GoalCardProps {
  goal: Shown<Goal>;
  onAddMoney: (goal: Goal) => void;
  onWithdraw: (goal: Goal) => void;
  onHistory: (goal: Goal) => void;
  onEdit: (goal: Goal) => void;
  onDelete: (goal: Goal) => void;
}

// How far it is, in words: the share of the target, or what the landscape looks like now that all of it is there. While the goal
// is being saved, only the API knows.
function HowFar({ goal }: { goal: Shown<Goal> }) {
  const { t } = useTranslation();
  if (goal.saving) return <Skeleton width="9em" height="1lh" />;
  return (
    <p>
      {goal.completed
        ? t(`goals.scenes.${sceneOf(goal)}.full`)
        : t('goals.shareOf', { percent: Math.floor(goal.progress), amount: formatVnd(goal.targetAmount) })}
    </p>
  );
}

// One savings goal: the whole card is a landscape that changes as far as money has been set aside. A press on it opens its
// history with everything else there is to know (HistoryDialog.tsx); a right click has all that can be done with it.
export default function GoalCard({ goal, onAddMoney, onWithdraw, onHistory, onEdit, onDelete }: GoalCardProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const { _id, name, savedAmount, progress = 0 } = goal;
  const scene = sceneOf(goal);

  return (
    <article className={styles.card} data-tools data-night={isNightScene(scene) || undefined} data-testid="goal-card" data-goal={_id} aria-labelledby={titleId} {...lockedWhile(goal.saving)}>
      <FundScene scene={scene} share={Math.min(1, progress / 100)} name={_id} />
      <div className={styles.words}>
        <h3 id={titleId}>
          <NameButton onClick={() => onHistory(goal)}>{name}</NameButton>
        </h3>
        <strong>{formatVnd(savedAmount)}</strong>
        <HowFar goal={goal} />
        <SrOnly role="progressbar" aria-labelledby={titleId} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-valuetext={t('goals.percentSaved', { percent: progress })} />
      </div>
      <span className={styles.edit}>
        <IconButton needsNetwork icon="edit" label={t('common.editName', { name })} onClick={() => onEdit(goal)} />
      </span>
      <div className={styles.buttons}>
        {/* Nothing saved, nothing to take out */}
        <Button needsNetwork size="sm" variant="glass" onClick={() => onWithdraw(goal)} disabled={savedAmount === 0}>
          {t('goals.withdraw')}
        </Button>
        <Button needsNetwork size="sm" variant="light" icon="plus" onClick={() => onAddMoney(goal)}>
          {t('goals.addMoney')}
        </Button>
      </div>
      <CardTools
        name={name}
        tools={[
          { icon: 'plus', text: t('goals.addMoney'), needsNetwork: true, onClick: () => onAddMoney(goal) },
          { icon: 'history', text: t('common.history'), onClick: () => onHistory(goal) },
          { icon: 'edit', text: t('common.edit'), needsNetwork: true, onClick: () => onEdit(goal) },
          { icon: 'trash', text: t('common.delete'), danger: true, needsNetwork: true, onClick: () => onDelete(goal) },
        ]}
      />
    </article>
  );
}
