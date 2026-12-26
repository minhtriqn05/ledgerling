import { shiftMonth } from '../../utils/vnDate.js';

// The charts show this many months, the chosen one last (like the API)
const MONTHS = 6;

// What the Dashboard draws while its numbers are on their way: all that is known without them, in its final size. A number
// that is missing is undefined, and what shows it keeps its place.
export const waitingSummary = (month) => ({
  accounts: {},
  byMonth: Array.from({ length: MONTHS }, (_, index) => ({ month: shiftMonth(month, index + 1 - MONTHS), income: 0, expense: 0 })),
});
