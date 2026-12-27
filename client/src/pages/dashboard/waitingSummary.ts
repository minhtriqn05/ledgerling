import type { Summary } from '../../api/types.ts';
import { shiftMonth } from '../../utils/vnDate.ts';

// The numbers of the Dashboard, of which any can still be on its way
export type DashboardNumbers = Partial<Omit<Summary, 'accounts' | 'byMonth'>> & {
  accounts?: Partial<Summary['accounts']>;
  byMonth: Pick<Summary['byMonth'][number], 'month' | 'income' | 'expense'>[];
};

// The charts show this many months, the chosen one last (like the API)
const MONTHS = 6;

// What the Dashboard draws while its numbers are on their way: all that is known without them, in its final size. A number
// that is missing is undefined, and what shows it keeps its place.
export const waitingSummary = (month: string): DashboardNumbers => ({
  accounts: {},
  byMonth: Array.from({ length: MONTHS }, (_, index) => ({ month: shiftMonth(month, index + 1 - MONTHS), income: 0, expense: 0 })),
});
