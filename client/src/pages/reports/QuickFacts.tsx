import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { MonthlyReport } from '../../api/types.ts';
import { categoryLabel } from '../../utils/emoji.ts';
import { formatDate, formatVnd } from '../../utils/format.ts';
import Card, { CardHeader } from '../../components/Card/Card.tsx';
import Skeleton, { WaitingText } from '../../components/Skeleton/Skeleton.tsx';
import CardRow from './CardRow.tsx';
import styles from './QuickFacts.module.css';

// A label and a big value (its place is kept while it is undefined), with an optional text below it, which always has room for
// two lines, so nothing below the card moves when it arrives.
interface FactProps {
  label: string;
  value?: ReactNode;
  detail?: ReactNode;
}

function Fact({ label, value, detail }: FactProps) {
  return (
    <Card className={styles.fact}>
      <CardHeader title={label} />
      <strong className={styles.value}>{value ?? <WaitingText />}</strong>
      {detail && <p className={styles.detail}>{detail}</p>}
    </Card>
  );
}

// "Food · 10 Oct 2026 · Big dinner"
const describeExpense = ({ category, date, note }: NonNullable<MonthlyReport['largestExpense']>) =>
  [categoryLabel(category), formatDate(date), note].filter(Boolean).join(' · ');

// Three small facts of a month. They are part of the answer of GET /api/reports/monthly, undefined while it loads;
// largestExpense is null in a month without expenses.
interface QuickFactsProps {
  averagePerDay?: number;
  noSpendDays?: number;
  largestExpense?: MonthlyReport['largestExpense'];
}

export default function QuickFacts({ averagePerDay, noSpendDays, largestExpense }: QuickFactsProps) {
  const { t } = useTranslation();
  const known = averagePerDay !== undefined;
  const largest = largestExpense
    ? { value: formatVnd(largestExpense.amount), detail: describeExpense(largestExpense) }
    : { value: '—', detail: t('reports.noExpensesThisMonth') };

  return (
    <CardRow label={t('reports.quickFacts')}>
      <Fact label={t('reports.averagePerDay')} value={known ? formatVnd(averagePerDay) : undefined} />
      <Fact label={t('reports.noSpendDays')} value={noSpendDays} />
      <Fact
        label={t('reports.largestExpense')}
        value={known ? largest.value : undefined}
        detail={known ? largest.detail : <Skeleton inline width="75%" />}
      />
    </CardRow>
  );
}
