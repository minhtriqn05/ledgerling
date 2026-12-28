import type { Budget } from '../../api/types.ts';
import type { Shown } from '../../data/patch.ts';

// What can still be spent within all limits together. One that is used up has nothing left, and takes nothing from the others.
// Before a new budget is saved nobody knows what was spent in its category, so it does not count yet.
export const leftWithin = (budgets: Shown<Budget>[]) =>
  budgets.reduce((sum, { spent, remaining }) => sum + (spent === undefined ? 0 : Math.max(remaining, 0)), 0);
