import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getDaily } from '../../api/stats.js';
import { useLoad } from '../../hooks/useLoad.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { formatVnd } from '../../utils/format.js';
import Legend from '../../components/Chart/Legend.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import MonthPicker from '../../components/MonthPicker/MonthPicker.jsx';
import CardNote from './CardNote.jsx';
import DailyExpenseChart from './DailyExpenseChart.jsx';
import DayDetails from './DayDetails.jsx';
import styles from './DailySpending.module.css';

// The daily chart with its own month (it starts at the month of the Dashboard), the totals of that month as the legend, and
// the day chosen in the chart. It loads its own data, so a failed request only affects this part.
export default function DailySpending({ startMonth }) {
  const { t } = useTranslation();
  const [month, setMonth] = useState(startMonth);
  const [selected, setSelected] = useState(null);
  const chartRef = useRef(null);
  const { data, loading, error, reload, refresh } = useLoad(() => getDaily(month), [month]);
  useLiveRefresh(['transactions', 'categories', 'goals', 'recurring'], refresh);

  const ready = !loading && !error;
  const days = ready ? data.days : [];
  const sum = (part) => days.reduce((total, day) => total + day[part], 0);
  const chosen = days.find((day) => day.date === selected);

  function changeMonth(next) {
    setMonth(next);
    setSelected(null);
  }

  // The button that closes the details goes away with them, so the focus returns to the day in the chart
  function closeDay() {
    chartRef.current.querySelector('[aria-pressed="true"]')?.focus();
    setSelected(null);
  }

  function renderChart() {
    if (loading) return <LoadingState>{t('dashboard.dailyLoading')}</LoadingState>;
    if (error) return <CardNote text={t('dashboard.dailyFailed')} onRetry={reload} />;
    // key: another month is a new chart, with its own day to start at
    return <DailyExpenseChart key={month} month={month} days={days} selected={selected} onSelect={setSelected} />;
  }

  return (
    <div className={styles.daily}>
      <div className={styles.top}>
        <Legend
          columns
          items={[
            {
              key: 'spent',
              name: t('dashboard.spentPart'),
              color: 'var(--chart-spent)',
              value: ready && <b data-testid="daily-spent">{formatVnd(sum('actual'))}</b>,
            },
            {
              key: 'saved',
              name: t('transactions.label.saving'),
              color: 'var(--pattern-saved)',
              value: ready && <b data-testid="daily-saved">{formatVnd(sum('saving'))}</b>,
            },
          ]}
        />
        {/* The Dashboard has a month picker of its own: the name tells the two apart in a screen reader */}
        <div role="group" aria-label={t('dashboard.expenseByDay')}>
          <MonthPicker month={month} onChange={changeMonth} />
        </div>
      </div>

      <div ref={chartRef} className={styles.chart}>
        {renderChart()}
      </div>

      {chosen && <DayDetails key={chosen.date} day={chosen.date} actual={chosen.actual} saving={chosen.saving} onClose={closeDay} />}
    </div>
  );
}
