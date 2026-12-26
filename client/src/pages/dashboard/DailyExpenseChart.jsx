import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatCompact, formatVnd, vndSymbol } from '../../utils/format.js';
import { formatLongDay } from '../../utils/reports.js';
import { formatMonth, todayInput } from '../../utils/vnDate.js';
import { ChartTooltip, niceTicks } from './DashboardCharts.jsx';
import styles from './DailyExpenseChart.module.css';

// A column cannot go under the baseline: a day that took back more savings than it set aside has no savings part (the
// card and the details of the day say how much was taken back)
const drawn = (amount) => Math.max(amount, 0);

// The spending of every day of a month: one column per day, what was really spent at the bottom and what was set aside for
// savings (striped) on top. A day without spending says "0đ". A click on a column (or Enter on it) chooses the day.
// It is made of buttons instead of a Recharts drawing: a day can be reached with the keyboard (one Tab stop for the
// chart, then the arrows, Home and End) and it is read with its amounts by a screen reader.
// Columns that would be too narrow on a phone keep their width and the chart scrolls sideways, starting at today.
// days: [{ date: 'YYYY-MM-DD', actual, saving }] from GET /api/stats/daily. selected: the chosen day or null.
export default function DailyExpenseChart({ month, days, selected, onSelect }) {
  const { t } = useTranslation();
  const frameRef = useRef(null);
  const scrollerRef = useRef(null);
  const columnsRef = useRef(null);
  const today = todayInput();
  // The day the card with the amounts is about ({ index, x }), under the mouse or reached with the keyboard
  const [tip, setTip] = useState(null);
  // The column the Tab key stops at: the last one that had the focus, else the chosen day, else today
  const [focused, setFocused] = useState(null);
  const indexOf = (day) => days.findIndex((d) => d.date === day);
  const tabStop = [focused ?? -1, indexOf(selected), indexOf(today), 0].find((index) => index >= 0 && index < days.length);

  const biggest = Math.max(...days.map((d) => drawn(d.actual) + drawn(d.saving)));
  const ticks = biggest > 0 ? niceTicks(biggest) : [0];
  const top = ticks[ticks.length - 1] || 1;
  const share = (amount) => `${(drawn(amount) / top) * 100}%`;

  // Where the month starts on a phone: at today (or the chosen day), and at the 1st for another month
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const column = columnsRef.current.children[Math.max(indexOf(selected ?? today), 0)];
    scroller.scrollLeft = column.offsetLeft - (scroller.clientWidth - column.offsetWidth) / 2;
    // Only for a new month: choosing a day must not move the chart
  }, [month]);

  function showTip(index) {
    const frame = frameRef.current.getBoundingClientRect();
    const column = columnsRef.current.children[index].getBoundingClientRect();
    setTip({ index, x: column.left - frame.left + column.width / 2 });
  }

  function handleKeyDown(event) {
    const target = { ArrowLeft: tabStop - 1, ArrowRight: tabStop + 1, Home: 0, End: days.length - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    columnsRef.current.children[Math.min(Math.max(target, 0), days.length - 1)].focus();
  }

  function handleFocus(event, index) {
    setFocused(index);
    // A click gives the focus too, but there the mouse (or the details of the day) already shows the amounts
    if (event.currentTarget.matches(':focus-visible')) showTip(index);
  }

  function renderColumn(day, index) {
    const total = day.actual + day.saving;
    const nothing = day.actual === 0 && day.saving === 0;
    const flat = drawn(day.actual) + drawn(day.saving) === 0;
    const label = formatLongDay(day.date);
    const classes = [styles.column, day.date === selected ? styles.selected : '', day.date === today ? styles.today : ''].filter(Boolean).join(' ');

    return (
      <button
        key={day.date}
        type="button"
        className={classes}
        tabIndex={index === tabStop ? 0 : -1}
        aria-pressed={day.date === selected}
        aria-current={day.date === today ? 'date' : undefined}
        aria-label={
          nothing
            ? t('dashboard.dayNothing', { day: label })
            : t('dashboard.dayColumn', { day: label, total: formatVnd(total), actual: formatVnd(day.actual), saving: formatVnd(day.saving) })
        }
        onClick={() => onSelect(day.date === selected ? null : day.date)}
        onPointerEnter={(event) => event.pointerType === 'mouse' && showTip(index)}
        onFocus={(event) => handleFocus(event, index)}
        onBlur={() => setTip(null)}
      >
        <span className={styles.bars}>
          {flat && <span className={styles.zero}>0{vndSymbol()}</span>}
          {day.saving > 0 && <span className={styles.saved} style={{ height: share(day.saving) }} />}
          {day.actual > 0 && <span className={styles.spent} style={{ height: share(day.actual) }} />}
        </span>
        <span className={styles.day}>{index + 1}</span>
      </button>
    );
  }

  const tipDay = tip && days[tip.index];

  return (
    <div ref={frameRef} className={styles.frame} style={{ '--days': days.length }}>
      <div className={styles.axis} aria-hidden="true">
        {ticks.map((tick) => (
          <span key={tick}>{formatCompact(tick)}</span>
        ))}
      </div>

      <div ref={scrollerRef} className={styles.scroller} onScroll={() => tip && showTip(tip.index)} onPointerLeave={() => setTip(null)}>
        <div className={styles.plot}>
          <div className={styles.grid} aria-hidden="true">
            {ticks.map((tick) => (
              <i key={tick} />
            ))}
          </div>
          <div
            ref={columnsRef}
            className={styles.columns}
            role="toolbar"
            aria-label={t('dashboard.dailyLabel', { month: formatMonth(month) })}
            onKeyDown={handleKeyDown}
          >
            {days.map(renderColumn)}
          </div>
        </div>
      </div>

      {tipDay && (
        <div className={styles.tip} aria-hidden="true">
          <ChartTooltip
            active
            label={formatLongDay(tipDay.date)}
            coordinate={{ x: tip.x }}
            payload={[
              { name: t('dashboard.spentPart'), value: tipDay.actual, payload: { fill: 'var(--chart-spent)' } },
              { name: t('transactions.label.saving'), value: tipDay.saving, payload: { fill: 'var(--chart-saved)' } },
              { name: t('common.totalExpense'), value: tipDay.actual + tipDay.saving },
            ]}
          />
        </div>
      )}
    </div>
  );
}
