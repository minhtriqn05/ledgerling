import { useTranslation } from 'react-i18next';
import type { Summary } from '../../api/types.ts';
import { useStoredBoolean } from '../../hooks/useStoredBoolean.ts';
import { formatMonthShort } from '../../utils/vnDate.ts';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.tsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.tsx';
import DailySpending from './DailySpending.tsx';
import MonthlyExpenseChart from './MonthlyExpenseChart.tsx';

// The spending over time, by month (the last 6 months) or by day (every day of a month). This device remembers the choice.
// byMonth: from GET /api/stats/summary, it ends with `month`, the month of the Dashboard.
interface SpendingChartProps {
  month: string;
  byMonth: Pick<Summary['byMonth'][number], 'month' | 'expense'>[];
}

export default function SpendingChart({ month, byMonth }: SpendingChartProps) {
  const { t } = useTranslation();
  const [daily, setDaily] = useStoredBoolean('ledgerling.dashboard.dailyChart');

  return (
    <CollapsibleCard
      id="dashboard.expenseByMonth"
      title={t(daily ? 'dashboard.expenseByDay' : 'dashboard.expenseByMonth')}
      subtitle={t(daily ? 'dashboard.dayHint' : 'dashboard.last6Months')}
      actions={
        <SegmentedControl
          label={t('dashboard.chartView')}
          options={[
            { value: 'day', label: t('dashboard.byDay') },
            { value: 'month', label: t('dashboard.byMonth') },
          ]}
          value={daily ? 'day' : 'month'}
          onChange={(value) => setDaily(value === 'day')}
        />
      }
    >
      {daily ? (
        // key: another month on the Dashboard is also the month to start from here
        <DailySpending key={month} startMonth={month} />
      ) : (
        <MonthlyExpenseChart
          data={byMonth.map((m) => ({ month: m.month, label: formatMonthShort(m.month), expense: m.expense }))}
          selected={month}
        />
      )}
    </CollapsibleCard>
  );
}
