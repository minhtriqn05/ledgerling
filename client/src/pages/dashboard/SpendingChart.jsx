import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getDaily } from '../../api/stats.js';
import { useLoad } from '../../hooks/useLoad.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { useStoredBoolean } from '../../hooks/useStoredBoolean.js';
import { formatVnd } from '../../utils/format.js';
import { formatMonthShort } from '../../utils/vnDate.js';
import Button from '../../components/Button/Button.jsx';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import MonthPicker from '../../components/MonthPicker/MonthPicker.jsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.jsx';
import DailyExpenseChart from './DailyExpenseChart.jsx';
import DayDetails from './DayDetails.jsx';
import { MonthlyExpenseChart } from './DashboardCharts.jsx';
import styles from './SpendingChart.module.css';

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
      subtitle={daily ? t('dashboard.dayHint') : t('dashboard.last6Months')}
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

// The daily chart with its own month (it starts at the month of the Dashboard), the totals of that month as the legend, and
// the day chosen in the chart. It loads its own data, so a failed request only affects this part.
function DailySpending({ startMonth }) {
  const { t } = useTranslation();
  const [month, setMonth] = useState(startMonth);
  const [selected, setSelected] = useState(null);
  const chartRef = useRef(null);
  const { data, loading, error, reload, refresh } = useLoad(() => getDaily(month), [month]);
  useLiveRefresh(['transactions', 'categories', 'goals', 'recurring'], refresh);

  function changeMonth(next) {
    setMonth(next);
    setSelected(null);
  }

  // The button that closes the details goes away with them, so the focus returns to the day in the chart
  function closeDay() {
    chartRef.current.querySelector('[aria-pressed="true"]')?.focus();
    setSelected(null);
  }

  const days = data?.days ?? [];
  const sum = (part) => days.reduce((total, day) => total + day[part], 0);
  const day = days.find((d) => d.date === selected);

  function renderChart() {
    if (loading) return <LoadingState>{t('dashboard.dailyLoading')}</LoadingState>;
    if (error) {
      return (
        <div className={styles.failed}>
          <p>{t('dashboard.dailyFailed')}</p>
          <Button variant="secondary" size="sm" onClick={reload}>
            {t('common.tryAgain')}
          </Button>
        </div>
      );
    }
    return <DailyExpenseChart month={month} days={days} selected={selected} onSelect={setSelected} />;
  }

  return (
    <div className={styles.daily}>
      <div className={styles.top}>
        <ul className={styles.legend}>
          <li>
            <i className={styles.spent} aria-hidden="true" />
            {t('dashboard.spentPart')}
            {!loading && !error && <b data-testid="daily-spent">{formatVnd(sum('actual'))}</b>}
          </li>
          <li>
            <i className={styles.saved} aria-hidden="true" />
            {t('transactions.label.saving')}
            {!loading && !error && <b data-testid="daily-saved">{formatVnd(sum('saving'))}</b>}
          </li>
        </ul>
        {/* The Dashboard has a month picker of its own: the name tells the two apart in a screen reader */}
        <div role="group" aria-label={t('dashboard.expenseByDay')}>
          <MonthPicker month={month} onChange={changeMonth} />
        </div>
      </div>

      <div ref={chartRef} className={styles.chart}>
        {renderChart()}
      </div>

      {day && !loading && <DayDetails key={day.date} day={day.date} actual={day.actual} saving={day.saving} onClose={closeDay} />}
    </div>
  );
}
