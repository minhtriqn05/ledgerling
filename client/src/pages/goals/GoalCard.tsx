import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { Goal } from '../../api/types.ts';
import type { Shown } from '../../data/patch.ts';
import { formatDate, formatPercent, formatVnd } from '../../utils/format.ts';
import { daysUntil, formatDaysLeft, monthlySaving } from '../../utils/goals.ts';
import Button from '../../components/Button/Button.tsx';
import Card from '../../components/Card/Card.tsx';
import Icon from '../../components/Icon.tsx';
import AmountProgress from '../../components/ItemCard/AmountProgress.tsx';
import CardButtons from '../../components/ItemCard/CardButtons.tsx';
import CardTools from '../../components/ItemCard/CardTools.tsx';
import CardTitle from '../../components/ItemCard/CardTitle.tsx';
import CardTop from '../../components/ItemCard/CardTop.tsx';
import styles from './GoalCard.module.css';

// The space after the dot does not break: a line never ends with the dot alone
const BETWEEN_WALLETS = ' ·\u00A0';

interface GoalCardProps {
  goal: Shown<Goal>;
  today?: string;
  onAddMoney: (goal: Goal) => void;
  onWithdraw: (goal: Goal) => void;
  onHistory: (goal: Goal) => void;
  onEdit: (goal: Goal) => void;
  onDelete: (goal: Goal) => void;
}

// "Due 31 Jan 2027" and the days that are left, in another color when they are over
function Deadline({ goal, today }: Pick<GoalCardProps, 'goal' | 'today'>) {
  const { t } = useTranslation();
  if (!goal.deadline) return null;
  const daysLeft = daysUntil(goal.deadline, today);
  const late = !goal.completed && daysLeft < 0;
  return (
    <p className={`${styles.deadline} ${late ? styles.late : ''}`}>
      <span>{t('goals.due', { date: formatDate(goal.deadline) })}</span>
      {!goal.completed && <span>{formatDaysLeft(daysLeft)}</span>}
    </p>
  );
}

// The wallets its money is set aside in
function InWallets({ goal }: Pick<GoalCardProps, 'goal'>) {
  const { t } = useTranslation();
  if (!goal.wallets?.length) return null;
  const list = goal.wallets.map((entry) => `${entry.wallet.name} ${formatVnd(entry.saved)}`).join(BETWEEN_WALLETS);
  return <p className={styles.wallets}>{t('goals.inWallets', { list })}</p>;
}

// One savings goal in the grid: color dot + name, "saved / target", a progress bar, the deadline with the days left,
// "Save X per month to reach it", and the Add money / Withdraw buttons.
// A completed goal gets a "Completed" label and a green bar. The history, edit and delete buttons are in the top corner.
// `today` ("YYYY-MM-DD") is only given by tests.
export default function GoalCard({ goal, today, onAddMoney, onWithdraw, onHistory, onEdit, onDelete }: GoalCardProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const { name, completed, progress } = goal;
  // While the goal is being saved, only the API knows how much is still to go
  const perMonth = goal.saving ? null : monthlySaving(goal, today);

  return (
    <Card
      data-tools
      className={`${styles.card} ${completed ? styles.completed : ''}`}
      lift
      saving={goal.saving}
      style={{ '--goal-color': goal.color }}
    >
      <CardTop head={<CardTitle id={titleId} mark={<i className={styles.dot} aria-hidden="true" />}>{name}</CardTitle>}>
        <CardTools
          name={name}
          size={16}
          tools={[
            { icon: 'plus', text: t('goals.addMoney'), menuOnly: true, needsNetwork: true, onClick: () => onAddMoney(goal) },
            { icon: 'history', text: t('common.history'), label: t('goals.historyOf', { name }), onClick: () => onHistory(goal) },
            { icon: 'edit', text: t('common.edit'), label: t('common.editName', { name }), needsNetwork: true, onClick: () => onEdit(goal) },
            { icon: 'trash', text: t('common.delete'), label: t('common.deleteName', { name }), danger: true, needsNetwork: true, onClick: () => onDelete(goal) },
          ]}
        />
      </CardTop>

      {completed && (
        <p className={styles.badge}>
          <Icon name="check" size={14} />
          {t('goals.completed')}
        </p>
      )}

      <AmountProgress
        titleId={titleId}
        amount={goal.savedAmount}
        total={goal.targetAmount}
        percent={progress}
        saving={goal.saving}
        percentText={t('goals.percentSaved', { percent: progress })}
      >
        <span>{completed ? t('goals.reached') : t('goals.toGo', { amount: formatVnd(goal.remaining) })}</span>
        <span className={styles.percent}>{formatPercent(progress)}</span>
      </AmountProgress>

      <Deadline goal={goal} today={today} />

      <InWallets goal={goal} />

      {perMonth !== null && <p className={styles.perMonth}>{t('goals.perMonth', { amount: formatVnd(perMonth) })}</p>}

      <CardButtons>
        <Button needsNetwork icon="plus" onClick={() => onAddMoney(goal)}>
          {t('goals.addMoney')}
        </Button>
        {/* Nothing saved, nothing to take out */}
        <Button needsNetwork variant="secondary" onClick={() => onWithdraw(goal)} disabled={goal.savedAmount === 0}>
          {t('goals.withdraw')}
        </Button>
      </CardButtons>
    </Card>
  );
}
