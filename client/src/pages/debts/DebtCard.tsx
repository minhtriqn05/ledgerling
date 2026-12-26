import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Debt } from '../../api/types.ts';
import { formatDate, formatVnd } from '../../utils/format.ts';
import { daysToDue, paidShare } from '../../utils/debts.ts';
import { formatDaysLeft } from '../../utils/goals.ts';
import Button from '../../components/Button/Button.tsx';
import Card from '../../components/Card/Card.tsx';
import Icon from '../../components/Icon.tsx';
import AmountProgress from '../../components/ItemCard/AmountProgress.tsx';
import CardTools from '../../components/ItemCard/CardTools.tsx';
import CardTitle from '../../components/ItemCard/CardTitle.tsx';
import CardTop from '../../components/ItemCard/CardTop.tsx';
import styles from './DebtCard.module.css';

function Fact({ label, late = false, children }: { label: string; late?: boolean; children: ReactNode }) {
  return (
    <div className={late ? styles.late : undefined}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

// The day, the due date with the days left, the wallet and the note, as a list of labels and values
function DebtFacts({ debt, today }: { debt: Debt; today?: string }) {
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

interface DebtCardProps {
  debt: Debt;
  today?: string;
  onPay: (debt: Debt) => void;
  onHistory: (debt: Debt) => void;
  onEdit: (debt: Debt) => void;
  onDelete: (debt: Debt) => void;
}

// One debt: who, borrowed (Đi vay) or lent (Cho vay), what is left of it, a bar with what was paid back out of the amount,
// its status (Còn nợ / Đã tất toán), the day, the due date, the wallet and the note. An open debt has the button that
// pays it back (Trả nợ) or collects it (Thu nợ). `today` ("YYYY-MM-DD") is only given by tests.
export default function DebtCard({ debt, today, onPay, onHistory, onEdit, onDelete }: DebtCardProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const name = debt.person;
  const borrowed = debt.kind === 'borrow';
  const settled = debt.status === 'settled';
  const share = paidShare(debt);
  const pay = { icon: borrowed ? 'arrowUpRight' : 'arrowDownLeft', text: t(borrowed ? 'debts.payBack' : 'debts.collect') } as const;

  return (
    <Card data-tools className={`${styles.card} ${styles[debt.kind]} ${settled ? styles.settled : ''}`} lift>
      <CardTop head={<span className={styles.kind}>{t(`debts.kind.${debt.kind}`)}</span>}>
        <CardTools
          name={name}
          size={16}
          tools={[
            !settled && { ...pay, menuOnly: true, needsNetwork: true, onClick: () => onPay(debt) },
            { icon: 'history', text: t('common.history'), label: t('debts.historyOf', { name }), onClick: () => onHistory(debt) },
            { icon: 'edit', text: t('common.edit'), label: t('common.editName', { name }), needsNetwork: true, onClick: () => onEdit(debt) },
            { icon: 'trash', text: t('common.delete'), label: t('common.deleteName', { name }), danger: true, needsNetwork: true, onClick: () => onDelete(debt) },
          ]}
        />
      </CardTop>

      <CardTitle id={titleId}>{name}</CardTitle>

      <AmountProgress
        titleId={titleId}
        amount={debt.remaining}
        caption={t(borrowed ? 'debts.leftToPay' : 'debts.leftToCollect')}
        percent={share}
        percentText={t(borrowed ? 'debts.paidShare' : 'debts.collectedShare', { percent: share })}
      >
        <span className={styles.paid}>
          {t(borrowed ? 'debts.history.summaryBorrow' : 'debts.history.summaryLend', {
            paid: formatVnd(debt.paid),
            principal: formatVnd(debt.principal),
          })}
        </span>
        <span className={`${styles.status} ${settled ? styles.statusSettled : styles.statusOpen}`}>
          {settled && <Icon name="check" size={12} />}
          {t(`debts.status.${debt.status}`)}
        </span>
      </AmountProgress>

      <DebtFacts debt={debt} today={today} />

      {!settled && (
        <Button needsNetwork icon={pay.icon} className={styles.payButton} onClick={() => onPay(debt)}>
          {pay.text}
        </Button>
      )}
    </Card>
  );
}
