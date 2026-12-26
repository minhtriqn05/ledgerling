import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate, formatVnd } from '../../utils/format.js';
import { daysToDue, paidShare } from '../../utils/debts.js';
import { formatDaysLeft } from '../../utils/goals.js';
import Card from '../../components/Card/Card.jsx';
import Button from '../../components/Button/Button.jsx';
import IconButton from '../../components/IconButton/IconButton.jsx';
import Icon from '../../components/Icon.jsx';
import styles from './DebtCard.module.css';

// One debt: who, borrowed (Đi vay) or lent (Cho vay), what is left of it out of the amount, a bar of what was paid back,
// its status (Còn nợ / Đã tất toán), the day, the due date, the account and the note. An open debt has the button that
// pays it back (Trả nợ) or collects it (Thu nợ). `today` ("YYYY-MM-DD") is only given by tests.
export default function DebtCard({ debt, today, onPay, onHistory, onEdit, onDelete }) {
  const { t } = useTranslation();
  const titleId = useId();
  const borrowed = debt.kind === 'borrow';
  const settled = debt.status === 'settled';
  const share = paidShare(debt);
  const days = daysToDue(debt, today);
  const late = days !== null && days < 0;

  return (
    <Card className={`${styles.card} ${styles[debt.kind]} ${settled ? styles.settled : ''}`} lift>
      <div className={styles.top}>
        <span className={styles.kind}>
          <Icon name={borrowed ? 'arrowDownLeft' : 'arrowUpRight'} size={14} />
          {t(`debts.kind.${debt.kind}`)}
        </span>
        <span className={styles.actions}>
          <IconButton icon="history" size={16} label={t('debts.historyOf', { name: debt.person })} onClick={() => onHistory(debt)} />
          <IconButton needsNetwork icon="edit" size={16} label={t('common.editName', { name: debt.person })} onClick={() => onEdit(debt)} />
          <IconButton needsNetwork icon="trash" size={16} label={t('common.deleteName', { name: debt.person })} danger onClick={() => onDelete(debt)} />
        </span>
      </div>

      <h2 id={titleId} className={styles.person}>{debt.person}</h2>

      <p className={styles.amounts}>
        <strong>{formatVnd(debt.remaining)}</strong>
        <span> / {formatVnd(debt.principal)}</span>
      </p>
      <p className={styles.caption}>{t(borrowed ? 'debts.leftToPay' : 'debts.leftToCollect')}</p>

      <div
        className={styles.track}
        role="progressbar"
        aria-labelledby={titleId}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={share}
        aria-valuetext={t(borrowed ? 'debts.paidShare' : 'debts.collectedShare', { percent: share })}
      >
        <span className={styles.bar} style={{ width: `${share}%` }} />
      </div>

      <div className={styles.footer}>
        <span>{t(borrowed ? 'debts.paid' : 'debts.collected', { amount: formatVnd(debt.paid) })}</span>
        <span className={`${styles.status} ${settled ? styles.statusSettled : styles.statusOpen}`}>
          {settled && <Icon name="check" size={12} />}
          {t(`debts.status.${debt.status}`)}
        </span>
      </div>

      <dl className={styles.facts}>
        <div>
          <dt>{t(borrowed ? 'debts.borrowedOn' : 'debts.lentOn')}</dt>
          <dd>{formatDate(debt.date)}</dd>
        </div>
        {debt.dueDate && (
          <div className={late ? styles.late : ''}>
            <dt>{t('debts.dueDate')}</dt>
            <dd>
              {formatDate(debt.dueDate)}
              {days !== null && ` · ${formatDaysLeft(days)}`}
            </dd>
          </div>
        )}
        {debt.wallet && (
          <div>
            <dt>{t('debts.wallet')}</dt>
            <dd>{debt.wallet.name}</dd>
          </div>
        )}
        {debt.note && (
          <div>
            <dt>{t('common.note')}</dt>
            <dd>{debt.note}</dd>
          </div>
        )}
      </dl>

      {!settled && (
        <div className={styles.buttons}>
          <Button needsNetwork icon={borrowed ? 'arrowUpRight' : 'arrowDownLeft'} onClick={() => onPay(debt)}>
            {t(borrowed ? 'debts.payBack' : 'debts.collect')}
          </Button>
        </div>
      )}
    </Card>
  );
}
