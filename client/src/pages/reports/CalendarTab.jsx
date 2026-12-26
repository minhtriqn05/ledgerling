import { useId } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getMonthlyReport } from '../../api/reports.js';
import { useWeekStart } from '../../context/AuthContext.jsx';
import { useLoad } from '../../hooks/useLoad.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { formatCompact, formatVnd } from '../../utils/format.js';
import { buildCalendar, dayTransactionsPath, formatLongDay, weekdayLabels } from '../../utils/reports.js';
import { formatMonth } from '../../utils/vnDate.js';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
import styles from './CalendarTab.module.css';

// The color of a day by its level: from nothing spent (0) to the busiest days of the month (4)
const SHADES = [styles.level0, styles.level1, styles.level2, styles.level3, styles.level4];

// The days of the month under the names of the week days. A click on a day opens the Transactions page filtered to that day.
// weekStart: 'monday' or 'sunday'. dailyExpense: [{ date: 'YYYY-MM-DD', total, saving }], one entry per day.
function DayGrid({ month, weekStart, dailyExpense }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { cells } = buildCalendar(month, dailyExpense, weekStart);
  // The ids of the sentences that describe each day (aria-describedby)
  const describedBy = useId();
  // The whole sentence of a day, read after its name (the day number and the short amount that are on screen)
  const sentence = ({ date, total }) =>
    total > 0
      ? t('reports.daySpent', { day: formatLongDay(date), amount: formatVnd(total) })
      : t('reports.dayNoSpending', { day: formatLongDay(date) });

  return (
    <>
      <div className={styles.grid} role="group" aria-label={t('reports.calendarOf', { month: formatMonth(month) })}>
        {weekdayLabels(weekStart).map((weekday) => (
          <span key={weekday} className={styles.weekday} aria-hidden="true">
            {weekday}
          </span>
        ))}

        {cells.map((cell, index) =>
          cell === null ? (
            <span key={`empty-${index}`} className={styles.empty} aria-hidden="true" />
          ) : (
            <button
              key={cell.date}
              type="button"
              className={`${styles.day} ${SHADES[cell.level]}`}
              aria-describedby={`${describedBy}-${cell.day}`}
              onClick={() => navigate(dayTransactionsPath(cell.date))}
            >
              <span className={styles.dayNumber}>{cell.day}</span>
              {cell.total > 0 && <span className={styles.dayAmount}>{formatCompact(cell.total)}</span>}
            </button>
          )
        )}
      </div>
      {/* The name of a day button is what it shows ("10", "1M"), so a person using voice control can say it;
          the full sentence is its description. Outside the grid, so the grid holds only the days. */}
      <div hidden>
        {cells.filter(Boolean).map((cell) => (
          <span key={cell.date} id={`${describedBy}-${cell.day}`}>
            {sentence(cell)}
          </span>
        ))}
      </div>
    </>
  );
}

// The Calendar tab: a month grid where the color of a day is stronger the more was spent on it (4 steps, relative to the
// busiest day). The numbers come from the same request as the Monthly tab (GET /api/reports/monthly).
// The week starts on the day chosen in Settings (weekStartsOn: 'monday' | 'sunday'); a prop overrides it.
export default function CalendarTab({ month, weekStartsOn }) {
  const { t } = useTranslation();
  const preferredWeekStart = useWeekStart();
  const weekStart = weekStartsOn ?? preferredWeekStart;
  const { data: report, loading, error, reload, refresh } = useLoad(() => getMonthlyReport(month), [month]);
  useLiveRefresh(['transactions', 'categories'], refresh);

  if (loading) return <LoadingState skeleton="cards">{t('reports.loadingCalendar')}</LoadingState>;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <CollapsibleCard
      id="reports.calendar"
      icon="calendar"
      tone="teal"
      title={t('reports.calendarTitle')}
      subtitle={formatMonth(month)}
      actions={
        <p className={styles.total}>
          {t('reports.spentThisMonth')} <strong>{formatVnd(report.totals.expense)}</strong>
        </p>
      }
    >
      <DayGrid month={month} weekStart={weekStart} dailyExpense={report.dailyExpense} />

      <div className={styles.legend} aria-hidden="true">
        <span>{t('reports.less')}</span>
        {SHADES.map((shade) => (
          <i key={shade} className={`${styles.swatch} ${shade}`} />
        ))}
        <span>{t('reports.more')}</span>
      </div>
      <p className={styles.hint}>{t('reports.calendarHint')}</p>
    </CollapsibleCard>
  );
}
