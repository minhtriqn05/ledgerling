import { useTranslation } from 'react-i18next';
import { categoryLabel } from '../../utils/emoji.js';
import { formatDate, formatVnd } from '../../utils/format.js';
import Card, { CardHeader } from '../../components/Card/Card.jsx';
import CardRow from './CardRow.jsx';
import styles from './QuickFacts.module.css';

// A label and a big value, with an optional second line
function Fact({ icon, tone, label, value, detail }) {
  return (
    <Card className={styles.fact}>
      <CardHeader icon={icon} tone={tone} title={label} />
      <strong className={styles.value}>{value}</strong>
      {detail && <p className={styles.detail}>{detail}</p>}
    </Card>
  );
}

// "Food · 10 Oct 2026 · Big dinner"
const describeExpense = ({ category, date, note }) => [categoryLabel(category), formatDate(date), note].filter(Boolean).join(' · ');

// Three small facts of a month. They are part of the answer of GET /api/reports/monthly; largestExpense is null in a month
// without expenses.
export default function QuickFacts({ averagePerDay, noSpendDays, largestExpense }) {
  const { t } = useTranslation();

  return (
    <CardRow label={t('reports.quickFacts')}>
      <Fact icon="chart" tone="sky" label={t('reports.averagePerDay')} value={formatVnd(averagePerDay)} />
      <Fact
        icon="calendar"
        tone="mint"
        label={t('reports.noSpendDays')}
        value={noSpendDays}
        detail={t('reports.daysWithoutExpense', { count: noSpendDays })}
      />
      <Fact
        icon="arrowUpRight"
        tone="coral"
        label={t('reports.largestExpense')}
        value={largestExpense ? formatVnd(largestExpense.amount) : '—'}
        detail={largestExpense ? describeExpense(largestExpense) : t('reports.noExpensesThisMonth')}
      />
    </CardRow>
  );
}
