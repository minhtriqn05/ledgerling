import { addDays, daysInMonth, shiftMonth } from "../../core/time/month.ts";

// The schedule of a recurring rule, calculated on days written as "YYYY-MM-DD" (Vietnam time).
// Same format, so comparing the strings compares the days.

export const FREQUENCIES = ["weekly", "monthly"] as const;
export type Frequency = (typeof FREQUENCIES)[number];

// The run after currentDay.
// A monthly rule always counts from the day of startDay, so 31 Jan -> 28 Feb -> 31 Mar (it does not stay on 28).
export function nextRunDay(frequency: Frequency, startDay: string, currentDay: string): string {
  if (frequency === "weekly") return addDays(currentDay, 7);
  const month = shiftMonth(currentDay.slice(0, 7), 1);
  const day = Math.min(Number(startDay.slice(8)), daysInMonth(month));
  return `${month}-${String(day).padStart(2, "0")}`;
}

// The first day of the month (the 1st) or of the week (Monday) after the one that holds day
export function nextPeriodStart(frequency: Frequency, day: string): string {
  if (frequency === "monthly") return `${shiftMonth(day.slice(0, 7), 1)}-01`;
  // getUTCDay: Sunday is 0, and the last day of its week
  return addDays(day, ((7 - new Date(day).getUTCDay()) % 7) + 1);
}

// The first run of the schedule on or after fromDay (startDay itself when fromDay is earlier)
export function firstRunDayFrom(frequency: Frequency, startDay: string, fromDay: string): string {
  let day = startDay;
  while (day < fromDay) day = nextRunDay(frequency, startDay, day);
  return day;
}
