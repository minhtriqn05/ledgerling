import api from './axios.js';

// Calls to the /stats endpoints (docs/api-plan.md, endpoints 15 and 77).
// Returns the `data` part of the API answer ({ success: true, data }).
// When a request fails, the axios error is thrown: show it with getErrorMessage() from ./axios.js.

// month: 'YYYY-MM' (optional; the server uses the current month in Vietnam time by default)
// Returns { month, currency, totalIncome, totalExpense, actualExpense, savingExpense, balance,
//           expenseByCategory: [{ categoryId, name, color, icon, type, total }],   // biggest first
//           byMonth: [{ month, income, expense, saving }],                       // 6 months, oldest first
//           accounts: { balance, saved, available, payable, receivable },         // the money now
//           hasTransactions }                                                     // false: not a single one, ever
// totalExpense = actualExpense (really spent) + savingExpense (set aside for savings goals).
export async function getSummary(month) {
  const response = await api.get('/stats/summary', { params: { month } });
  return response.data.data;
}

// The daily chart: { month, currency, days: [{ date: 'YYYY-MM-DD', actual, saving }] }, every day of the month
export async function getDaily(month) {
  const response = await api.get('/stats/daily', { params: { month } });
  return response.data.data;
}
