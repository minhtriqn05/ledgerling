import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate, formatVnd } from '../../utils/format.js';
import { daysToDue, paidShare } from '../../utils/debts.js';
import { formatDaysLeft } from '../../utils/goals.js';
import Button from '../../components/Button/Button.jsx';
import Card from '../../components/Card/Card.jsx';
import Icon from '../../components/Icon.jsx';
import IconButton from '../../components/IconButton/IconButton.jsx';
import AmountProgress from '../../components/ItemCard/AmountProgress.jsx';
import CardTitle from '../../components/ItemCard/CardTitle.jsx';
import CardTop from '../../components/ItemCard/CardTop.jsx';
import styles from './DebtCard.module.css';

function Fact({ label, late = false, children }) {
  return (
    <div className={late ? styles.late : undefined}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

// The day, the due date with the days left, the wallet and the note, as a list of labels and values
function DebtFacts({ debt, today }) {
  const { t } = useTranslation();
  const days = daysToDue(debt, today);
  return (
    <dl className={styles.facts}>
      <Fact label={t(debt.kind === 'borrow' ? 'debts.borrowedOn' : 'debts.lentOn')}>{formatDate(debt.date)}</Fact>
      {debt.dueDate && (
        <Fact label={t('debts.dueDate')} late={days !== null && days < 0}>
          {formatDate(debt.dueDate)}
          {days !== null && ` · ${formatDaysLeft(days)}`}
        </Fact>
      )}
      {debt.wallet && <Fact label={t('debts.wallet')}>{debt.wallet.name}</Fact>}
      {debt.note && <Fact label={t('common.note')}>{debt.note}</Fact>}
    </dl>
  );
}

// One debt: who, borrowed (Đi vay) or lent (Cho vay), what is left of it out of the amount, a bar of what was paid back,
// its status (Còn nợ / Đã tất toán), the day, the due date, the wallet and the note. An open debt has the button that
// pays it back (Trả nợ) or collects it (Thu nợ). `today` ("YYYY-MM-DD") is only given by tests.
export default function DebtCard({ debt, today, onPay, onHistory, onEdit, onDelete }) {
  const { t } = useTranslation();
  const titleId = useId();
  const name = debt.person;
  const borrowed = debt.kind === 'borrow';
  const settled = debt.status === 'settled';
  const share = paidShare(debt);

  return (
    <Card className={`${styles.card} ${styles[debt.kind]} ${settled ? styles.settled : ''}`} lift>
      <CardTop
        head={
          <span className={styles.kind}>
            <Icon name={borrowed ? 'arrowDownLeft' : 'arrowUpRight'} size={14} />
            {t(`debts.kind.${debt.kind}`)}
          </span>
        }
      >
        <IconButton icon="history" size={16} label={t('debts.historyOf', { name })} onClick={() => onHistory(debt)} />
        <IconButton needsNetwork icon="edit" size={16} label={t('common.editName', { name })} onClick={() => onEdit(debt)} />
        <IconButton needsNetwork icon="trash" size={16} label={t('common.deleteName', { name })} danger onClick={() => onDelete(debt)} />
      </CardTop>

      <CardTitle id={titleId}>{name}</CardTitle>

      <AmountProgress
        titleId={titleId}
        amount={debt.remaining}
        total={debt.principal}
        caption={t(borrowed ? 'debts.leftToPay' : 'debts.leftToCollect')}
        percent={share}
        percentText={t(borrowed ? 'debts.paidShare' : 'debts.collectedShare', { percent: share })}
      >
        <span className={styles.paid}>{t(borrowed ? 'debts.paid' : 'debts.collected', { amount: formatVnd(debt.paid) })}</span>
        <span className={`${styles.status} ${settled ? styles.statusSettled : styles.statusOpen}`}>
          {settled && <Icon name="check" size={12} />}
          {t(`debts.status.${debt.status}`)}
        </span>
      </AmountProgress>

      <DebtFacts debt={debt} today={today} />

      {!settled && (
        <Button needsNetwork icon={borrowed ? 'arrowUpRight' : 'arrowDownLeft'} className={styles.payButton} onClick={() => onPay(debt)}>
          {t(borrowed ? 'debts.payBack' : 'debts.collect')}
        </Button>
      )}
    </Card>
  );
}
