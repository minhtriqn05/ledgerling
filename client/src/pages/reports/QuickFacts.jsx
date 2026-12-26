import { useTranslation } from 'react-i18next';
import { categoryLabel } from '../../utils/emoji.js';
import { formatDate, formatVnd } from '../../utils/format.js';
import Card, { CardHeader } from '../../components/Card/Card.jsx';
import Skeleton, { WaitingText } from '../../components/Skeleton/Skeleton.jsx';
import CardRow from './CardRow.jsx';
import styles from './QuickFacts.module.css';

// A label and a big value (its place is kept while it is undefined), with an optional text below it, which always has room for
// two lines, so nothing below the card moves when it arrives.
function Fact({ icon, tone, label, value, detail }) {
  return (
    <Card className={styles.fact}>
      <CardHeader icon={icon} tone={tone} title={label} />
      <strong className={styles.value}>{value ?? <WaitingText />}</strong>
      {detail && <p className={styles.detail}>{detail}</p>}
    </Card>
  );
}

// "Food · 10 Oct 2026 · Big dinner"
const describeExpense = ({ category, date, note }) => [categoryLabel(category), formatDate(date), note].filter(Boolean).join(' · ');

// Three small facts of a month. They are part of the answer of GET /api/reports/monthly, undefined while it loads;
// largestExpense is null in a month without expenses.
export default function QuickFacts({ averagePerDay, noSpendDays, largestExpense }) {
  const { t } = useTranslation();
  const known = averagePerDay !== undefined;
  const largest = largestExpense
    ? { value: formatVnd(largestExpense.amount), detail: describeExpense(largestExpense) }
    : { value: '—', detail: t('reports.noExpensesThisMonth') };

  return (
    <CardRow label={t('reports.quickFacts')}>
      <Fact icon="chart" tone="sky" label={t('reports.averagePerDay')} value={known ? formatVnd(averagePerDay) : undefined} />
      <Fact icon="calendar" tone="mint" label={t('reports.noSpendDays')} value={noSpendDays} />
      <Fact
        icon="arrowUpRight"
        tone="coral"
        label={t('reports.largestExpense')}
        value={known ? largest.value : undefined}
        detail={known ? largest.detail : <Skeleton inline width="75%" />}
      />
    </CardRow>
  );
}
