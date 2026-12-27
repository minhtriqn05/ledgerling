import type { Daily } from '../../api/types.ts';
import { daySpending } from '../../utils/reports.ts';

export type Day = Daily['days'][number];

// The amounts of a day from GET /api/stats/daily. actual: what was really spent. saving: what was set aside for savings,
// below 0 when more was taken back than set aside.

// What the day adds to the expense of its month
export const dayTotal = ({ actual, saving }: Pick<Day, 'actual' | 'saving'>) => actual + saving;

// What went out that day, which is the height of its column: savings taken back do not undo what was spent
export const moneyOut = (day: Day) => daySpending({ total: dayTotal(day), saving: day.saving });
