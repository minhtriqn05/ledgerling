import { askTogether } from './together.ts';

// The /stats endpoints (docs/api-plan.md, "Dashboard"). A month is 'YYYY-MM'.

// totalExpense = actualExpense (really spent) + savingExpense (set aside for savings goals)
export const getSummary = (month?: string) => askTogether('summary', '/stats/summary', { month });

// Every day of the month, for the daily chart
export const getDaily = (month?: string) => askTogether('daily', '/stats/daily', { month });
