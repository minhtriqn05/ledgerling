import { useTranslation } from 'react-i18next';
import { useStoredBoolean } from '../../hooks/useStoredBoolean.js';
import { formatMonthShort } from '../../utils/vnDate.js';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.jsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.jsx';
import DailySpending from './DailySpending.jsx';
import { MonthlyExpenseChart } from './DashboardCharts.jsx';

// The spending over time, by month (the last 6 months) or by day (every day of a month). This device remembers the choice.
// byMonth: from GET /api/stats/summary, it ends with `month`, the month of the Dashboard.
export default function SpendingChart({ month, byMonth }) {
  const { t } = useTranslation();
  const [daily, setDaily] = useStoredBoolean('ledgerling.dashboard.dailyChart');

  return (
    <CollapsibleCard
      id="dashboard.expenseByMonth"
      icon="chart"
      tone="sky"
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
