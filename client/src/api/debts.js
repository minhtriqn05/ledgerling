import api from './axios.js';

// Calls to the /debts endpoints (docs/api-plan.md, "Debts", endpoints 72–76).
// Each function returns the `data` part of the API answer ({ success: true, data }).
// When a request fails, the axios error is thrown: show it with getErrorMessage() from ./axios.js.
// A debt is paid back with createTransaction() (a Trả nợ / Thu nợ category and the debtId), not here.

// filters (optional): status ('open' | 'settled'), kind ('borrow' | 'lend').
// Returns my debts, open ones first. Each one has `kind`, `person`, `dueDate` (or null), `principal`, `paid`,
// `remaining`, `status`, and the `date`, `wallet`, `category` and `note` of the transaction that opened it.
export async function getDebts(filters = {}) {
  const response = await api.get('/debts', { params: filters });
  return response.data.data;
}

// The debt with its `history`: every transaction of it, newest first
export async function getDebt(id) {
  const response = await api.get(`/debts/${id}`);
  return response.data.data;
}

// debt: { kind: 'borrow' | 'lend', person, amount, walletId, date, dueDate ('YYYY-MM-DD' or null), note, categoryId }
export async function createDebt(debt) {
  const response = await api.post('/debts', debt);
  return response.data.data;
}

// changes: any of { person, amount, walletId, date, dueDate, note, categoryId }. The kind cannot change.
export async function updateDebt(id, changes) {
  const response = await api.patch(`/debts/${id}`, changes);
  return response.data.data;
}

// Deletes the debt and every transaction of it. Returns { _id, deletedTransactions }.
export async function deleteDebt(id) {
  const response = await api.delete(`/debts/${id}`);
  return response.data.data;
}
