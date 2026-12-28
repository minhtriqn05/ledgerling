import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { dailyOf } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { useStoredBoolean } from '../../hooks/useStoredBoolean.ts';
import { dayBars, spentOn, waitingDays, type SpendingBar } from '../../utils/spendingBars.ts';
import { formatMonth, todayInput } from '../../utils/vnDate.ts';
import SpendingBars from '../../components/Chart/SpendingBars.tsx';
import ChartWithSide from '../../components/Chart/ChartWithSide.tsx';
import DayList from '../../components/DayList/DayList.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import MonthsChart from '../../components/MonthFacts/MonthsChart.tsx';
import PageSection from '../../components/PageSection/PageSection.tsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.tsx';
import type { DashboardNumbers } from './waitingSummary.ts';

// The day that is read first: today, and in a month that is over the last day with spending
function firstDay(bars: SpendingBar[]) {
  const today = bars.find(({ key }) => key === todayInput());
  return (today ?? bars.findLast((bar) => spentOn(bar) > 0) ?? bars[0]!).key;
}

function DailyChart({ month }: { month: string }) {
  const { t } = useTranslation();
  const [day, setDay] = useState<string>();
  const { data, error, reload } = useAnswer(dailyOf(month));
  if (error) return <ErrorState message={t('dashboard.dailyFailed')} onRetry={reload} />;

  const bars = dayBars(data?.days ?? waitingDays(month));
  const chosen = day ?? firstDay(bars);
  return (
    <ChartWithSide side={<DayList day={chosen} waiting={!data} />}>
      <SpendingBars key={data ? 'here' : 'waiting'} kind="day" label={t('dashboard.dailyLabel', { month: formatMonth(month) })} bars={bars} selected={chosen} onSelect={setDay} />
    </ChartWithSide>
  );
}

interface SpendingChartProps {
  month: string;
  byMonth: DashboardNumbers['byMonth'];
}

// The spending over time, by day (every day of the month) or by month (the last 6), and beside it what the chosen column is made of.
// This device remembers the choice.
// byMonth: from GET /api/stats/summary, it ends with `month`, the month of the Dashboard.
export default function SpendingChart({ month, byMonth }: SpendingChartProps) {
  const { t } = useTranslation();
  const [daily, setDaily] = useStoredBoolean('ledgerling.dashboard.dailyChart', true);

  return (
    <PageSection
      title={t(daily ? 'dashboard.expenseByDay' : 'dashboard.expenseByMonth')}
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
      {/* key: another month starts from the day or the month it is about */}
      {daily ? <DailyChart key={month} month={month} /> : <MonthsChart key={month} label={t('dashboard.barLabel')} months={byMonth} first={month} />}
    </PageSection>
  );
}
