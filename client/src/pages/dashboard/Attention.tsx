import { useTranslation } from 'react-i18next';
import type { Debt } from '../../api/types.ts';
import { allDebts } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { daysToDue } from '../../utils/debts.ts';
import { formatSignedVnd, formatVnd } from '../../utils/format.ts';
import { formatDaysLeft } from '../../utils/goals.ts';
import { currentMonth } from '../../utils/vnDate.ts';
import FittingNumber from '../../components/Amount/FittingNumber.tsx';
import Card, { CardHeader } from '../../components/Card/Card.tsx';
import Icon from '../../components/Icon.tsx';
import styles from './Attention.module.css';
import type { DashboardNumbers } from './waitingSummary.ts';

type Open = (kind: Debt['kind']) => void;

// The debts the user borrowed are money that will go out, the ones the user lent are money that will come in
const DEBT_NAMES = { borrow: 'payable', lend: 'receivable' } as const;

// What is still open of the debts of one kind; a click opens their list
function DebtTotal({ kind, value, isNow, onOpen }: { kind: Debt['kind']; value?: number; isNow: boolean; onOpen: Open }) {
  const { t } = useTranslation();
  const name = DEBT_NAMES[kind];
  return (
    <button type="button" className={styles.total} aria-haspopup="dialog" onClick={() => onOpen(kind)}>
      <span className={styles.label}>{t(isNow ? `debts.${name}` : `dashboard.now.${name}`)}</span>
      <FittingNumber value={value === undefined ? undefined : formatVnd(value)} data-testid={`stat-${name}`} />
      <span className={styles.more}>
        {t('dashboard.seeDebts')}
        <Icon name="chevronRight" size={14} />
      </span>
    </button>
  );
}

const SOON_DAYS = 14;
const AT_MOST = 3;

// The open debts that are overdue or due within two weeks, the first one first
function dueSoon(debts: Debt[]) {
  const withDays = debts.map((debt) => ({ debt, days: daysToDue(debt) }));
  return withDays
    .filter((due): due is { debt: Debt; days: number } => due.days !== null && due.days <= SOON_DAYS)
    .sort((a, b) => a.days - b.days)
    .slice(0, AT_MOST);
}

function DueSoon({ onOpen }: { onOpen: Open }) {
  const { t } = useTranslation();
  const due = dueSoon(useAnswer(allDebts).data ?? []);
  if (due.length === 0) return null;

  return (
    <div>
      <h3 className={styles.title}>{t('dashboard.dueSoon')}</h3>
      <ul className={styles.list}>
        {due.map(({ debt, days }) => (
          <li key={debt._id}>
            <button type="button" className={styles.due} aria-haspopup="dialog" onClick={() => onOpen(debt.kind)}>
              <span className={styles.person}>{debt.person}</span>
              <span className={styles.amount}>{formatSignedVnd(debt.remaining, debt.kind === 'lend' ? 'income' : 'expense')}</span>
              <span className={styles.when} data-late={days < 0 || undefined}>
                {formatDaysLeft(days)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// What needs somebody to act: the money still to pay back and to collect, and the debts that are due. The open debts are
// always those of today, so beside the numbers of another month they say so.
interface AttentionProps {
  month: string;
  accounts: NonNullable<DashboardNumbers['accounts']>;
  onOpenDebts: Open;
}

export default function Attention({ month, accounts, onOpenDebts }: AttentionProps) {
  const { t } = useTranslation();
  const isNow = month === currentMonth();
  return (
    <Card>
      <CardHeader title={t('dashboard.attention')} />
      <div className={styles.totals}>
        <DebtTotal kind="borrow" value={accounts.payable} isNow={isNow} onOpen={onOpenDebts} />
        <DebtTotal kind="lend" value={accounts.receivable} isNow={isNow} onOpen={onOpenDebts} />
      </div>
      <DueSoon onOpen={onOpenDebts} />
    </Card>
  );
}
