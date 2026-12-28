import { addDays, dayStart, vietnamDay } from "./month.ts";

// The hours of the day in Vietnam, for what the app says by itself.
const HOUR_MS = 60 * 60 * 1000;
export const MORNING = 7;
export const NIGHT = 22;

export const hourOf = (moment: Date) => Math.floor((moment.getTime() - dayStart(vietnamDay(moment)).getTime()) / HOUR_MS);
export const atHour = (day: string, hour: number) => new Date(dayStart(day).getTime() + hour * HOUR_MS);

// Between 22:00 and 7:00 nobody wants to hear anything: the next morning at 7:00. The rest of the day: the moment itself.
export function afterTheNight(moment: Date): Date {
  const hour = hourOf(moment);
  const day = vietnamDay(moment);
  if (hour >= NIGHT) return atHour(addDays(day, 1), MORNING);
  return hour < MORNING ? atHour(day, MORNING) : moment;
}
