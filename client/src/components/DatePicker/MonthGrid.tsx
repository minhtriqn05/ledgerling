import type { KeyboardEvent } from 'react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { addDays, addMonths, isOutside, monthDays, weekdayIndex } from '../../utils/datePicker.ts';
import { formatLongDay, weekdayLabels } from '../../utils/reports.ts';
import { formatMonth, todayInput } from '../../utils/vnDate.ts';
import { EASE_OUT } from '../Motion/ease.ts';
import { useStill } from '../Motion/useStill.ts';
import type { CalendarState } from './useCalendar.ts';
import styles from './MonthGrid.module.css';

// The month grid slides left or right, the way the month changed
const slide = {
  enter: (direction: number) => ({ x: direction * 28, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (direction: number) => ({ x: direction * -28, opacity: 0 }),
};

// Where each key goes from the focused day
const MOVES: Record<string, (day: string) => string> = {
  ArrowLeft: (day) => addDays(day, -1),
  ArrowRight: (day) => addDays(day, 1),
  ArrowUp: (day) => addDays(day, -7),
  ArrowDown: (day) => addDays(day, 7),
  Home: (day) => addDays(day, -weekdayIndex(day)),
  End: (day) => addDays(day, 6 - weekdayIndex(day)),
  PageUp: (day) => addMonths(day, -1),
  PageDown: (day) => addMonths(day, 1),
};

function Weekdays() {
  return (
    <div className={styles.weekdays} aria-hidden="true">
      {weekdayLabels().map((weekday, index) => (
        <span key={index}>{weekday}</span>
      ))}
    </div>
  );
}

interface MonthGridProps {
  calendar: CalendarState;
  value: string;
  min?: string;
  max?: string;
  onChoose: (day: string) => void;
}

// The weekdays and, below them, the days of the month on screen. calendar: the state from useCalendar().
export default function MonthGrid({ calendar, value, min, max, onChoose }: MonthGridProps) {
  const { view, focused, direction, moveTo } = calendar;
  const still = useStill();
  const today = todayInput();

  function handleKeyDown(event: KeyboardEvent) {
    if (!MOVES[event.key]) return;
    event.preventDefault();
    moveTo(MOVES[event.key]!(focused));
  }

  function drawDay(day: string) {
    const classes = [styles.day];
    if (day.slice(0, 7) !== view) classes.push(styles.otherMonth);
    if (day === today) classes.push(styles.today);
    if (day === value) classes.push(styles.selected);
    return (
      <button
        key={day}
        type="button"
        className={classes.join(' ')}
        data-day={day}
        tabIndex={day === focused ? 0 : -1}
        aria-label={formatLongDay(day)}
        aria-pressed={day === value}
        aria-current={day === today ? 'date' : undefined}
        disabled={isOutside(day, min, max)}
        onClick={() => onChoose(day)}
      >
        {Number(day.slice(8))}
      </button>
    );
  }

  return (
    <>
      <Weekdays />
      <div className={styles.viewport}>
        <AnimatePresence initial={false} mode="popLayout" custom={direction}>
          <m.div
            key={view}
            data-month={view}
            className={styles.days}
            role="group"
            aria-label={formatMonth(view)}
            onKeyDown={handleKeyDown}
            custom={direction}
            variants={slide}
            initial={still ? false : 'enter'}
            animate="center"
            exit="exit"
            transition={{ duration: 0.2, ease: EASE_OUT }}
          >
            {monthDays(view).map(drawDay)}
          </m.div>
        </AnimatePresence>
      </div>
    </>
  );
}
