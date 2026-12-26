import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatVnd, vndSymbol } from '../../utils/format.js';
import { formatLongDay } from '../../utils/reports.js';
import { formatMonth, todayInput } from '../../utils/vnDate.js';
import { dayTotal, moneyOut } from './dayAmounts.js';
import styles from './DayColumns.module.css';

// One day: what was really spent at the bottom, what was set aside for savings (striped) on top of it, and the number of
// the day below. A day with nothing to draw says "0đ".
// top: the amount at the upper edge of the chart. Any other prop goes to the <button>.
function DayColumn({ day, top, selected, today, ...rest }) {
  const { t } = useTranslation();
  const { date, actual, saving } = day;
  const label = formatLongDay(date);
  const classes = [styles.column, selected ? styles.selected : '', today ? styles.today : ''].filter(Boolean).join(' ');
  const share = (amount) => `${(amount / top) * 100}%`;

  return (
    <button
      type="button"
      className={classes}
      aria-pressed={selected}
      aria-current={today ? 'date' : undefined}
      aria-label={
        actual === 0 && saving === 0
          ? t('dashboard.dayNothing', { day: label })
          : t('dashboard.dayColumn', { day: label, total: formatVnd(dayTotal(day)), actual: formatVnd(actual), saving: formatVnd(saving) })
      }
      {...rest}
    >
      <span className={styles.bars}>
        {moneyOut(day) === 0 && <span className={styles.zero}>0{vndSymbol()}</span>}
        {/* No part for savings below 0, a column cannot go under the baseline: the name and the details of the day say it */}
        {saving > 0 && <span className={styles.saved} style={{ height: share(saving) }} />}
        {actual > 0 && <span className={styles.spent} style={{ height: share(actual) }} />}
      </span>
      <span className={styles.day}>{Number(date.slice(8))}</span>
    </button>
  );
}

// The columns of the daily chart. A click on one (or Enter on it) chooses the day, once more lets it go.
// They are one Tab stop: the last column that had the focus, before that the one at `start`. The arrows, Home and End move
// along the days. onPoint(index): a day is under the mouse, or it was reached with the keyboard; onLeave: it lost the focus.
export default function DayColumns({ ref, month, days, top, start, selected, onSelect, onPoint, onLeave }) {
  const { t } = useTranslation();
  const [focused, setFocused] = useState(null);
  const tabStop = focused ?? start;
  const today = todayInput();

  function handleKeyDown(event) {
    const last = days.length - 1;
    const target = { ArrowLeft: tabStop - 1, ArrowRight: tabStop + 1, Home: 0, End: last }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    event.currentTarget.children[Math.min(Math.max(target, 0), last)].focus();
  }

  function handleFocus(event, index) {
    setFocused(index);
    // A click gives the focus too, but there the mouse (or the details of the day) already shows the amounts
    if (event.currentTarget.matches(':focus-visible')) onPoint(index);
  }

  return (
    <div
      ref={ref}
      className={styles.columns}
      role="toolbar"
      aria-label={t('dashboard.dailyLabel', { month: formatMonth(month) })}
      onKeyDown={handleKeyDown}
      onBlur={onLeave}
    >
      {days.map((day, index) => (
        <DayColumn
          key={day.date}
          day={day}
          top={top}
          selected={day.date === selected}
          today={day.date === today}
          tabIndex={index === tabStop ? 0 : -1}
          onClick={() => onSelect(day.date === selected ? null : day.date)}
          onPointerEnter={(event) => event.pointerType === 'mouse' && onPoint(index)}
          onFocus={(event) => handleFocus(event, index)}
        />
      ))}
    </div>
  );
}
