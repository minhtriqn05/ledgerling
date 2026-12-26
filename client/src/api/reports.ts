import { call } from './call.ts';
import { askTogether } from './together.ts';

// The /reports and /insights endpoints (docs/api-plan.md, "Reports"). A month is 'YYYY-MM'; without one the server takes the
// current month in Vietnam.

// While the month is running, previousTotals are only its days so far, one month earlier
export const getMonthlyReport = (month?: string) => call('GET /reports/monthly', { query: { month } });

export const getYearlyReport = (year?: number | string) => call('GET /reports/yearly', { query: { year } });

// At most 6, warnings first. `link` is a path inside the app.
export const getInsights = (month?: string) => askTogether('insights', '/insights', { month });
