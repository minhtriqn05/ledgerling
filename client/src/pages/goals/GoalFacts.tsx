import { useTranslation } from 'react-i18next';
import type { Goal } from '../../api/types.ts';
import { formatDate, formatVnd } from '../../utils/format.ts';
import { daysUntil, formatDaysLeft, monthlySaving } from '../../utils/goals.ts';
import styles from './GoalFacts.module.css';

// The space after the dot does not break: a line never ends with the dot alone
const BETWEEN_WALLETS = ' ·\u00A0';

interface GoalFactsProps {
  goal: Goal;
  today?: string;
}

// "Due 31 Jan 2027" and the days that are left, in another color when they are over
function Deadline({ goal, today }: GoalFactsProps) {
  const { t } = useTranslation();
  if (!goal.deadline) return null;
  const daysLeft = daysUntil(goal.deadline, today);
  return (
    <p className={!goal.completed && daysLeft < 0 ? styles.late : undefined}>
      <span>{t('goals.due', { date: formatDate(goal.deadline) })}</span>
      {!goal.completed && <span>{formatDaysLeft(daysLeft)}</span>}
    </p>
  );
}

// The wallets its money is set aside in
function InWallets({ goal }: { goal: Goal }) {
  const { t } = useTranslation();
  if (!goal.wallets?.length) return null;
  const list = goal.wallets.map((entry) => `${entry.wallet.name} ${formatVnd(entry.saved)}`).join(BETWEEN_WALLETS);
  return <p>{t('goals.inWallets', { list })}</p>;
}

// What a savings goal is about beside its history: how much is there and how much is still to go, its deadline, how much to set
// aside each month to reach it, and where the money is. `today` ("YYYY-MM-DD") is only given by tests.
export default function GoalFacts({ goal, today }: GoalFactsProps) {
  const { t } = useTranslation();
  const perMonth = monthlySaving(goal, today);
  return (
    <div className={styles.facts}>
      <p>
        <strong>{t('goals.savedOf', { saved: formatVnd(goal.savedAmount), target: formatVnd(goal.targetAmount) })}</strong>
        <span>{goal.completed ? t('goals.reached') : t('goals.toGo', { amount: formatVnd(goal.remaining) })}</span>
      </p>
      <Deadline goal={goal} today={today} />
      {perMonth !== null && <p>{t('goals.perMonth', { amount: formatVnd(perMonth) })}</p>}
      <InWallets goal={goal} />
    </div>
  );
}
