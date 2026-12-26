import { useEffect, useRef, useState } from 'react';
import { addMonths, clampDay } from '../../utils/datePicker.ts';
import { todayInput } from '../../utils/vnDate.ts';

interface Limits {
  value: string;
  min?: string;
  max?: string;
}

export type CalendarState = ReturnType<typeof useCalendar>;

// The state of a calendar: is it open, the month on screen and the day that holds the keyboard focus in its grid.
// panelRef goes on the element around the calendar.
export function useCalendar({ value, min, max }: Limits) {
  const panelRef = useRef<HTMLDivElement>(null);
  const focusDay = useRef(false); // true when the focused day must take the keyboard focus after the next render
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(''); // the month on screen, "YYYY-MM"
  const [focused, setFocused] = useState(''); // the day that holds the keyboard focus in the grid
  const [direction, setDirection] = useState(0); // the way the month changed: -1 back, 1 forward

  useEffect(() => {
    if (!open || !focusDay.current) return;
    focusDay.current = false;
    panelRef.current?.querySelector<HTMLElement>(`[data-month="${view}"] [data-day="${focused}"]`)?.focus();
  }, [open, view, focused]);

  function openCalendar() {
    const start = clampDay(value || todayInput(), min, max);
    setFocused(start);
    setView(start.slice(0, 7));
    setDirection(0);
    focusDay.current = true;
    setOpen(true);
  }

  function showMonth(month: string) {
    if (month === view) return;
    setDirection(month > view ? 1 : -1);
    setView(month);
  }

  // The arrow buttons change the month; the focus stays on the button
  function shiftMonth(delta: number) {
    setFocused(clampDay(addMonths(focused, delta), min, max));
    showMonth(addMonths(`${view}-01`, delta).slice(0, 7));
  }

  // The arrow keys move the focus from day to day, into the next month too
  function moveTo(day: string) {
    const next = clampDay(day, min, max);
    focusDay.current = true;
    setFocused(next);
    showMonth(next.slice(0, 7));
  }

  return { panelRef, open, view, focused, direction, openCalendar, close: () => setOpen(false), shiftMonth, moveTo };
}
