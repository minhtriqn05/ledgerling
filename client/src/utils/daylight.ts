import { vietnamHour } from './vnDate.ts';

export type Daylight = 'night' | 'dawn' | 'noon' | 'dusk';

// The light over the terraces at this hour in Vietnam. It follows the greeting (partOfDay in vnDate.ts), except that the
// afternoon turns golden at four.
export function daylight(now?: Date): Daylight {
  const hour = vietnamHour(now);
  if (hour < 5 || hour >= 18) return 'night';
  if (hour < 11) return 'dawn';
  return hour < 16 ? 'noon' : 'dusk';
}
