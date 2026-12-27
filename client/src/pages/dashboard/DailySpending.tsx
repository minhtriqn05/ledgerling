import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { dailyOf } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { formatVnd } from '../../utils/format.ts';
import Legend from '../../components/Chart/Legend.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import MonthPicker from '../../components/MonthPicker/MonthPicker.tsx';
import CardNote from './CardNote.tsx';
import DailyExpenseChart from './DailyExpenseChart.tsx';
import DayDetails from './DayDetails.tsx';
import styles from './DailySpending.module.css';

// The daily chart with its own month (it starts at the month of the Dashboard), the totals of that month as the legend, and
// the day chosen in the chart.
export default function DailySpending({ startMonth }: { startMonth: string }) {
  const { t } = useTranslation();
  const [month, setMonth] = useState(startMonth);
  const [selected, setSelected] = useState<string | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const { data, loading, error, reload } = useAnswer(dailyOf(month));

  const ready = !loading && !error;
  // Ready means not loading and no error: the answer is there
  const days = ready ? data!.days : [];
  const sum = (part: 'actual' | 'saving') => days.reduce((total, day) => total + day[part], 0);
  const chosen = days.find((day) => day.date === selected);

  function changeMonth(next: string) {
    setMonth(next);
    setSelected(null);
  }

  // The button that closes the details goes away with them, so the focus returns to the day in the chart
  function closeDay() {
    chartRef.current!.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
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
