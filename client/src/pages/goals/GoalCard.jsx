import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate, formatPercent, formatVnd } from '../../utils/format.js';
import { daysUntil, formatDaysLeft, monthlySaving } from '../../utils/goals.js';
import Button from '../../components/Button/Button.jsx';
import Card from '../../components/Card/Card.jsx';
import Icon from '../../components/Icon.jsx';
import IconButton from '../../components/IconButton/IconButton.jsx';
import AmountProgress from '../../components/ItemCard/AmountProgress.jsx';
import CardButtons from '../../components/ItemCard/CardButtons.jsx';
import CardTitle from '../../components/ItemCard/CardTitle.jsx';
import CardTop from '../../components/ItemCard/CardTop.jsx';
import styles from './GoalCard.module.css';

// The space after the dot does not break: a line never ends with the dot alone
const BETWEEN_WALLETS = ' ·\u00A0';

// One savings goal in the grid: color dot + name, "saved / target", a progress bar, the deadline with the days left,
// "Save X per month to reach it", and the Add money / Withdraw buttons.
// A completed goal gets a "Completed" label and a green bar. The history, edit and delete buttons are in the top corner.
// Under the bar: the wallets its money is set aside in.
// `today` ("YYYY-MM-DD") is only given by tests.
export default function GoalCard({ goal, today, onAddMoney, onWithdraw, onHistory, onEdit, onDelete }) {
  const { t } = useTranslation();
  const titleId = useId();
  const { name, completed, progress } = goal;
  const daysLeft = goal.deadline ? daysUntil(goal.deadline, today) : null;
  // While the goal is being saved, only the API knows how much is still to go
  const perMonth = goal.saving ? null : monthlySaving(goal, today);
  const late = !completed && daysLeft !== null && daysLeft < 0;

  return (
    <Card
      className={`${styles.card} ${completed ? styles.completed : ''}`}
      lift
      saving={goal.saving}
      style={{ '--goal-color': goal.color }}
    >
      <CardTop head={<CardTitle id={titleId} mark={<i className={styles.dot} aria-hidden="true" />}>{name}</CardTitle>}>
        <IconButton icon="history" size={16} label={t('goals.historyOf', { name })} onClick={() => onHistory(goal)} />
        <IconButton needsNetwork icon="edit" size={16} label={t('common.editName', { name })} onClick={() => onEdit(goal)} />
        <IconButton needsNetwork icon="trash" size={16} label={t('common.deleteName', { name })} danger onClick={() => onDelete(goal)} />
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

      {goal.deadline && (
        <p className={`${styles.deadline} ${late ? styles.late : ''}`}>
          <span>{t('goals.due', { date: formatDate(goal.deadline) })}</span>
          {!completed && <span>{formatDaysLeft(daysLeft)}</span>}
        </p>
      )}

      {goal.wallets?.length > 0 && (
        <p className={styles.wallets}>
          {t('goals.inWallets', { list: goal.wallets.map((entry) => `${entry.wallet.name} ${formatVnd(entry.saved)}`).join(BETWEEN_WALLETS) })}
        </p>
      )}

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
