import api from './client.js';
import { askTogether } from './together.js';

// Calls to the /budgets endpoints (docs/api-plan.md, endpoints 16–19).
// Each function returns the `data` part of the API answer ({ success: true, data }).
// A request that fails throws: show the error with getErrorMessage() from ./client.js.

// month: 'YYYY-MM' (optional; the server uses the current month by default)
// Returns the budgets of that month, sorted by category name. Each one has `category` ({ _id, name, color }),
// `amount`, `spent`, `remaining`, `percent` and `status` ('ok' | 'warning' | 'over').
export const getBudgets = (month) => askTogether('budgets', '/budgets', month ? { month } : {});

// budget: { categoryId, month, amount }
export async function createBudget(budget) {
  const response = await api.post('/budgets', budget);
  return response.data.data;
}

// Copies the budgets of fromMonth to toMonth (categories that already have one are skipped).
// Returns { copied }: how many budgets were created.
export async function copyBudgets(fromMonth, toMonth) {
  const response = await api.post('/budgets/copy', { fromMonth, toMonth });
  return response.data.data;
}

// Only the amount can change.
// changes: { amount, version }, version from seenVersion() in ./versions.js
export async function updateBudget(id, changes) {
  const response = await api.patch(`/budgets/${id}`, changes);
  return response.data.data;
}

// Returns { _id } of the deleted budget.
export async function deleteBudget(id) {
  const response = await api.delete(`/budgets/${id}`);
  return response.data.data;
}
