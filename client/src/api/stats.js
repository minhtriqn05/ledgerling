import { askTogether } from './together.js';

// Calls to the /stats endpoints (docs/api-plan.md, endpoints 15 and 77).
// Returns the `data` part of the API answer ({ success: true, data }).
// A request that fails throws: show the error with getErrorMessage() from ./client.js.

// month: 'YYYY-MM' (optional; the server uses the current month in Vietnam time by default)
// Returns { month, currency, totalIncome, totalExpense, actualExpense, savingExpense, balance,
//           expenseByCategory: [{ categoryId, name, color, icon, type, total }],   // biggest first
//           byMonth: [{ month, income, expense, saving }],                       // 6 months, oldest first
//           accounts: { balance, saved, available, payable, receivable },         // the money now
//           hasTransactions }                                                     // false: not a single one, ever
// totalExpense = actualExpense (really spent) + savingExpense (set aside for savings goals).
export const getSummary = (month) => askTogether('summary', '/stats/summary', { month });

// The daily chart: { month, currency, days: [{ date: 'YYYY-MM-DD', actual, saving }] }, every day of the month
export const getDaily = (month) => askTogether('daily', '/stats/daily', { month });
