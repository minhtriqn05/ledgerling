import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MonthlyReport, Preferences } from '../../api/types.ts';
import { useWeekStart } from '../../context/AuthContext.tsx';
import { reportOfMonth } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { formatCompact, formatVnd } from '../../utils/format.ts';
import { buildCalendar, formatLongDay, isAhead, weekdayLabels, type CalendarDay } from '../../utils/reports.ts';
import { daysOfMonth, formatMonth, todayInput } from '../../utils/vnDate.ts';
import ChartWithSide from '../../components/Chart/ChartWithSide.tsx';
import DayList from '../../components/DayList/DayList.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import SrOnly from '../../components/SrOnly/SrOnly.tsx';
import styles from './CalendarTab.module.css';

const LEVELS = [1, 2, 3, 4];

// "3 days without spending."
export function CalendarWords({ period: month }: { period: string }) {
  const { t } = useTranslation();
  const { data } = useAnswer(reportOfMonth(month));
  if (!data) return '…';
  return data.noSpendDays > 0 ? t('reports.freeDays', { count: data.noSpendDays }) : t('reports.noFreeDays');
}

interface DayProps {
  cell: CalendarDay;
  known: boolean; // false while the report loads
  chosen: boolean;
  onChoose: (date: string) => void;
}

// A screen reader hears what was spent. A day that is still to come, or not known yet, is no day without spending: only its name.
function Day({ cell: { date, day, total, saving, level }, known, chosen, onChoose }: DayProps) {
  const { t } = useTranslation();
  const ahead = isAhead(date, total);
  const parts = { day: formatLongDay(date), amount: formatVnd(total) };
  const said = () => (known && !ahead ? t(total > 0 ? 'reports.daySpent' : 'reports.dayNoSpending', parts) : parts.day);
  return (
    <button
      type="button"
      className={styles.day}
      data-level={level}
      data-ahead={ahead || undefined}
      aria-pressed={chosen}
      aria-current={date === todayInput() ? 'date' : undefined}
      onClick={() => onChoose(date)}
    >
      <b aria-hidden="true">{day}</b>
      <SrOnly>
        {said()}
        {saving > 0 && ` ${t('reports.daySaved', { amount: formatVnd(saving) })}`}
      </SrOnly>
      <small aria-hidden="true">{total > 0 && formatCompact(total)}</small>
      {saving > 0 && <i aria-hidden="true" />}
    </button>
  );
}

function Legend() {
  const { t } = useTranslation();
  return (
    <p className={styles.legend} aria-hidden="true">
      <span>{t('reports.less')}</span>
      {LEVELS.map((level) => (
        <i key={level} data-level={level} />
      ))}
      <span>{t('reports.more')}</span>
      <em>{t('reports.withSaving')}</em>
    </p>
  );
}

// The day that is read first: today, and in another month the last day with spending
function firstDay(month: string, days: MonthlyReport['dailyExpense']) {
  if (todayInput().startsWith(month)) return todayInput();
  return (days.findLast(({ total }) => total > 0) ?? days[0]!).date;
}

// The days of a month under the names of the week days. The more was spent on one, the stronger its color (4 steps, see intensityLevel);
// a dot says that something was set aside. A press on one shows what it is made of. The numbers come from the same request as the
// report of the month. The week starts on the day chosen in Settings; a prop overrides it.
export default function CalendarTab({ period: month, weekStartsOn }: { period: string; weekStartsOn?: Preferences['weekStartsOn'] }) {
  const { t } = useTranslation();
  const preferred = useWeekStart();
  const weekStart = weekStartsOn ?? preferred;
  const [chosen, setChosen] = useState<string>();
  const { data: report, loading, error, reload } = useAnswer(reportOfMonth(month));
  if (error) return <ErrorState message={error} onRetry={reload} />;

  // The days are there before anything is known about them
  const days = report?.dailyExpense ?? daysOfMonth(month).map((date) => ({ date, total: 0, saving: 0 }));
  const cells = buildCalendar(month, days, weekStart);
  const day = chosen ?? firstDay(month, days);
  const total = cells.find((cell) => cell?.date === day)?.total;

  return (
    <ChartWithSide side={<DayList day={day} total={total ?? 0} />}>
      <SrOnly role="status">{loading && t('reports.loadingCalendar')}</SrOnly>
      <div className={styles.grid} role="group" aria-label={t('reports.calendarOf', { month: formatMonth(month) })}>
        {weekdayLabels(weekStart).map((weekday) => (
          <span key={weekday} aria-hidden="true">
            {weekday}
          </span>
        ))}
        {cells.map((cell, index) =>
          cell ? <Day key={cell.date} cell={cell} known={Boolean(report)} chosen={cell.date === day} onChoose={setChosen} /> : <span key={`empty-${index}`} aria-hidden="true" />
        )}
      </div>
      <Legend />
    </ChartWithSide>
  );
}
