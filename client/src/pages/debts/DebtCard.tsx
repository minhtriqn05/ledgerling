import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { Debt } from '../../api/types.ts';
import type { Shown } from '../../data/patch.ts';
import { daysToDue, paidShare } from '../../utils/debts.ts';
import { formatVnd } from '../../utils/format.ts';
import { formatDaysLeft } from '../../utils/goals.ts';
import { lockedWhile } from '../../utils/locked.ts';
import { formatDayShort, toDateInput } from '../../utils/vnDate.ts';
import Button from '../../components/Button/Button.tsx';
import CardTools from '../../components/CardTools/CardTools.tsx';
import NameButton from '../../components/NameButton/NameButton.tsx';
import PersonMark from '../../components/PersonMark/PersonMark.tsx';
import ProgressBar from '../../components/ProgressBar/ProgressBar.tsx';
import styles from './DebtCard.module.css';

interface DebtCardProps {
  debt: Shown<Debt>;
  today?: string;
  onPay: (debt: Debt) => void;
  onHistory: (debt: Debt) => void;
  onEdit: (debt: Debt) => void;
  onDelete: (debt: Debt) => void;
}

// "Due 5/1, 3 days left", in another color once it is late. `today` ("YYYY-MM-DD") is only given by tests.
function DueDate({ debt, today }: { debt: Debt; today?: string }) {
  const { t } = useTranslation();
  const days = daysToDue(debt, today);
  if (days === null) return <span>{t('debts.noDueDate')}</span>;
  return (
    <>
      <span>{t('debts.due', { date: formatDayShort(toDateInput(debt.dueDate!)) })}</span>
      <span className={days < 0 ? styles.late : undefined}>{formatDaysLeft(days)}</span>
    </>
  );
}

// One open debt: who, when it is due, what is left of it, how much was paid back already, and the button that pays it back (Trả nợ)
// or collects it (Thu nợ). A press on the name opens everything else there is to know (DebtHistoryDialog.tsx).
export default function DebtCard({ debt, today, onPay, onHistory, onEdit, onDelete }: DebtCardProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const { person, kind, remaining, paid, principal } = debt;
  const borrowed = kind === 'borrow';
  const share = paidShare(debt);
  const pay = t(borrowed ? 'entry.kinds.repay' : 'entry.kinds.collect');

  return (
    <article data-tools className={styles.card} data-kind={kind} data-testid="debt-card" aria-labelledby={titleId} {...lockedWhile(debt.saving)}>
      <PersonMark name={person} />
      <div className={styles.who}>
        <h3 id={titleId}>
          <NameButton onClick={() => onHistory(debt)}>{person}</NameButton>
        </h3>
        <small>
          <DueDate debt={debt} today={today} />
        </small>
      </div>
      <div className={styles.left}>
        <strong>{formatVnd(remaining)}</strong>
        <small>{t('debts.left')}</small>
      </div>
      <span className={styles.bar}>
        <ProgressBar
          tone={borrowed ? 'debt' : 'income'}
          percent={share}
          percentText={t(borrowed ? 'debts.paidShare' : 'debts.collectedShare', { percent: share })}
          aria-labelledby={titleId}
        />
      </span>
      <small className={styles.paid}>
        {t(borrowed ? 'debts.history.summaryBorrow' : 'debts.history.summaryLend', { paid: formatVnd(paid), principal: formatVnd(principal) })}
      </small>
      <Button needsNetwork size="sm" aria-label={`${pay}: ${person}`} onClick={() => onPay(debt)}>
        {pay}
      </Button>
      <CardTools
        name={person}
        tools={[
          { icon: borrowed ? 'arrowUpRight' : 'arrowDownLeft', text: pay, needsNetwork: true, onClick: () => onPay(debt) },
          { icon: 'history', text: t('common.history'), onClick: () => onHistory(debt) },
          { icon: 'edit', text: t('common.edit'), needsNetwork: true, onClick: () => onEdit(debt) },
          { icon: 'trash', text: t('common.delete'), danger: true, needsNetwork: true, onClick: () => onDelete(debt) },
        ]}
      />
    </article>
  );
}
