import { useTranslation } from 'react-i18next';
import type { MonthlyReport } from '../../api/types.ts';
import { formatVnd } from '../../utils/format.ts';
import NumberRow from '../../components/NumberRow/NumberRow.tsx';
import PageSection from '../../components/PageSection/PageSection.tsx';
import { WaitingText } from '../../components/Skeleton/Skeleton.tsx';
import ChangeBadge from './ChangeBadge.tsx';
import DailyExpenseChart from './DailyExpenseChart.tsx';
import styles from './MonthDays.module.css';

// How much more or less money was left than in the same period last month; null when nothing came in or went out in it
function balanceChange({ totals, previousTotals: before }: MonthlyReport) {
  return before.income === 0 && before.expense === 0 ? null : totals.balance - before.balance;
}

interface TotalProps {
  kind: 'income' | 'expense' | 'balance';
  name: string;
  total?: number;
  change?: number | null;
}

// "↑ 13.6% vs the same period last month". The badge has the whole sentence for screen readers, so the words beside it are for the eye.
function Total({ kind, name, total, change }: TotalProps) {
  const { t } = useTranslation();
  return (
    <div>
      <span>{name}</span>
      <strong data-tone={kind}>{total === undefined ? <WaitingText /> : formatVnd(total)}</strong>
      <small>
        {change === null && t('reports.noDataLastMonth')}
        {typeof change === 'number' && (
          <>
            <ChangeBadge change={change} kind={kind} /> <span aria-hidden="true">{t('reports.vsLastMonth')}</span>
          </>
        )}
      </small>
    </div>
  );
}

// The month next to the same days of the one before: its totals, and what went out day by day.
// report: undefined while it loads. All of it is there without the numbers then, so nothing jumps when they come.
export default function MonthDays({ month, report }: { month: string; report?: MonthlyReport }) {
  const { t } = useTranslation();
  const { totals, changes } = report ?? {};
  return (
    <PageSection title={t('reports.besideLastMonth')}>
      <div className={styles.both}>
        <NumberRow label={t('reports.besideLastMonth')}>
          <Total kind="income" name={t('common.income')} total={totals?.income} change={changes?.income} />
          <Total kind="expense" name={t('common.totalExpense')} total={totals?.expense} change={changes?.expense} />
          <Total kind="balance" name={t('common.net')} total={totals?.balance} change={report && balanceChange(report)} />
          <div>
            <span>{t('reports.averagePerDay')}</span>
            <strong>{report ? formatVnd(report.averagePerDay) : <WaitingText />}</strong>
          </div>
        </NumberRow>
        <div>
          <DailyExpenseChart month={month} dailyExpense={report?.dailyExpense} previousDailyExpense={report?.previousDailyExpense} />
        </div>
      </div>
    </PageSection>
  );
}
