import { useId } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useWeekStart } from '../../context/AuthContext.jsx';
import { reportOfMonth } from '../../data/queries.js';
import { useAnswer } from '../../data/useAnswer.js';
import { monthDays } from '../../utils/datePicker.js';
import { formatCompact, formatVnd } from '../../utils/format.js';
import { buildCalendar, dayTransactionsPath, formatLongDay, isAhead, weekdayLabels } from '../../utils/reports.js';
import { formatMonth, formatMonthTitle, todayInput } from '../../utils/vnDate.js';
import Changing from '../../components/Changing/Changing.jsx';
import Vnd from '../../components/Amount/Vnd.jsx';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.jsx';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
import SrOnly from '../../components/SrOnly/SrOnly.jsx';
import styles from './CalendarTab.module.css';

// The color of a day by its level: from nothing spent (0) to the days with the most spending (4)
const SHADES = [styles.level0, styles.level1, styles.level2, styles.level3, styles.level4];

// The days of a month whose report is not there yet
const daysWithoutTotals = (month) =>
  monthDays(month)
    .filter((date) => date.startsWith(month))
    .map((date) => ({ date, total: 0 }));

// One day. The name of the button is what it shows ("10", "1M"), so a person using voice control can say it; the whole sentence
// is its description. descriptionId: undefined for a day about which there is nothing to say yet.
function Day({ cell: { date, day, total, level }, descriptionId, onOpen }) {
  const ahead = isAhead(date, total);
  const isToday = date === todayInput();
  return (
    <button
      type="button"
      className={`${styles.day} ${ahead ? styles.ahead : SHADES[level]} ${isToday ? styles.today : ''}`}
      aria-current={isToday ? 'date' : undefined}
      aria-describedby={ahead ? undefined : descriptionId}
      onClick={() => onOpen(date)}
    >
      <span className={styles.dayNumber}>{day}</span>
      {total > 0 && <span className={styles.dayAmount}>{formatCompact(total)}</span>}
    </button>
  );
}

// The days of the month under the names of the week days. A click on a day opens the Transactions page filtered to that day.
// weekStart: 'monday' or 'sunday'. dailyExpense: [{ date: 'YYYY-MM-DD', total, saving }], one entry per day; undefined while
// the report loads: then the days are there without a color, and nothing says yet what was spent on them.
function DayGrid({ month, weekStart, dailyExpense }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const cells = buildCalendar(month, dailyExpense ?? daysWithoutTotals(month), weekStart);
  // The ids of the sentences that describe each day (aria-describedby)
  const describedBy = useId();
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
            <Day
              key={cell.date}
              cell={cell}
              descriptionId={dailyExpense && `${describedBy}-${cell.day}`}
              onOpen={(date) => navigate(dayTransactionsPath(date))}
            />
          )
        )}
      </div>
      {/* The descriptions stand outside the grid, so the grid holds only the days */}
      {dailyExpense && (
        <div hidden>
          {cells.filter(Boolean).map((cell) => (
            <span key={cell.date} id={`${describedBy}-${cell.day}`}>
              {sentence(cell)}
            </span>
          ))}
        </div>
      )}
    </>
  );
}

// The Calendar tab: a month grid where the color of a day is stronger the more was spent on it (4 steps, see intensityLevel).
// Today has a ring, and the days after it are pale: nothing is known about them yet.
// The numbers come from the same request as the Monthly tab (GET /api/reports/monthly).
// The week starts on the day chosen in Settings (weekStartsOn: 'monday' | 'sunday'); a prop overrides it.
export default function CalendarTab({ month, weekStartsOn }) {
  const { t } = useTranslation();
  const preferredWeekStart = useWeekStart();
  const weekStart = weekStartsOn ?? preferredWeekStart;
  const { data: report, loading, error, reload, changing } = useAnswer(reportOfMonth(month), { keepPrevious: true });

  if (error) return <ErrorState message={error} onRetry={reload} />;
  const shown = report?.month ?? month;

  return (
    <Changing busy={changing}>
      <SrOnly role="status">{loading && t('reports.loadingCalendar')}</SrOnly>
      <CollapsibleCard
        id="reports.calendar"
        icon="calendar"
        tone="teal"
        title={t('reports.calendarTitle')}
        subtitle={formatMonthTitle(shown)}
        actions={
          <p className={styles.total}>
            {t('reports.spentThisMonth')}{' '}
            <strong>
              <Vnd value={report?.totals.expense} />
            </strong>
          </p>
        }
      >
        <DayGrid month={shown} weekStart={weekStart} dailyExpense={report?.dailyExpense} />

        <div className={styles.legend} aria-hidden="true">
          <span>{t('reports.less')}</span>
          {SHADES.map((shade) => (
            <i key={shade} className={`${styles.swatch} ${shade}`} />
          ))}
          <span>{t('reports.more')}</span>
        </div>
      </CollapsibleCard>
    </Changing>
  );
}
