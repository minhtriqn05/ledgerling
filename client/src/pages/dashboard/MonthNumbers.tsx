import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Debt } from '../../api/types.ts';
import { allDebts } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { formatVnd } from '../../utils/format.ts';
import { currentMonth, formatMonth } from '../../utils/vnDate.ts';
import FittingNumber from '../../components/Amount/FittingNumber.tsx';
import Vnd from '../../components/Amount/Vnd.tsx';
import NumberRow from '../../components/NumberRow/NumberRow.tsx';
import styles from './MonthNumbers.module.css';
import type { DashboardNumbers } from './waitingSummary.ts';

interface PartProps {
  to: string;
  label: string;
  value?: number;
  testId: string;
  tone?: 'income';
  children: ReactNode;
}

function Part({ to, label, value, testId, tone, children }: PartProps) {
  return (
    <Link to={to}>
      <span>{label}</span>
      <FittingNumber value={value === undefined ? undefined : formatVnd(value)} data-testid={testId} data-tone={tone} />
      {children}
    </Link>
  );
}

// What went out: the whole amount, and as a bar and in words the two parts it has
function Expense({ month, summary }: MonthNumbersProps) {
  const { t } = useTranslation();
  const { totalExpense, savingExpense } = summary;
  const actual = summary.actualExpense ?? totalExpense;
  const saving = totalExpense === undefined ? undefined : (savingExpense ?? 0);
  return (
    <Part to={`/transactions?month=${month}&kind=expense`} label={t('common.totalExpense')} value={totalExpense} testId="stat-expense">
      <span className={styles.bar} aria-hidden="true">
        <i style={{ flexGrow: Math.max(actual ?? 0, 0) }} />
        <i style={{ flexGrow: Math.max(saving ?? 0, 0) }} />
      </span>
      <small>
        {t('dashboard.spentPart')}{' '}
        <b data-testid="stat-expense-actual">
          <Vnd value={actual} />
        </b>
        <br />
        {t('transactions.label.saving')}{' '}
        <b data-testid="stat-expense-saving">
          <Vnd value={saving} />
        </b>
      </small>
    </Part>
  );
}

function Income({ month, summary: { totalIncome, balance } }: MonthNumbersProps) {
  const { t } = useTranslation();
  return (
    <Part to={`/transactions?month=${month}&kind=income`} label={t('common.totalIncome')} value={totalIncome} testId="stat-income" tone="income">
      <small>
        {t((balance ?? 0) >= 0 ? 'dashboard.earnedMore' : 'dashboard.spentMore')}{' '}
        <b data-testid="stat-net">
          <Vnd value={balance === undefined ? undefined : Math.abs(balance)} />
        </b>
      </small>
    </Part>
  );
}

// The debts the user borrowed are money that will go out, the ones the user lent are money that will come in
const DEBT_NAMES = { borrow: 'payable', lend: 'receivable' } as const;

// What is still open of the debts of one kind, and whose they are. It is always what is open today, so beside the numbers of another
// month it says "now".
function DebtTotal({ kind, isNow, value }: { kind: Debt['kind']; isNow: boolean; value?: number }) {
  const { t } = useTranslation();
  const name = DEBT_NAMES[kind];
  const open = useAnswer(allDebts).data?.filter((debt) => debt.kind === kind && debt.remaining > 0) ?? [];
  const people = [...new Set(open.map((debt) => debt.person))].join(', ');
  return (
    <Part to="/debts" label={t(isNow ? `debts.${name}` : `dashboard.now.${name}`)} value={value} testId={`stat-${name}`}>
      <small className={styles.people}>{people || (value === 0 && t(`dashboard.no.${name}`))}</small>
    </Part>
  );
}

interface MonthNumbersProps {
  month: string;
  summary: DashboardNumbers;
}

// The four numbers of a month: what went out, what came in, and what is still to be paid and to be collected. Each one opens the list
// it adds up. All from GET /api/stats/summary; while they load they are undefined and their places are kept.
export default function MonthNumbers({ month, summary }: MonthNumbersProps) {
  const { t } = useTranslation();
  const isNow = month === currentMonth();
  return (
    <NumberRow label={t('common.totalsFor', { period: formatMonth(month) })}>
      <Expense month={month} summary={summary} />
      <Income month={month} summary={summary} />
      <DebtTotal kind="borrow" isNow={isNow} value={summary.accounts?.payable} />
      <DebtTotal kind="lend" isNow={isNow} value={summary.accounts?.receivable} />
    </NumberRow>
  );
}
