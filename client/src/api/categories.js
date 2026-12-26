import api from './client.js';
import { askTogether } from './together.js';

// Calls to the /categories endpoints (docs/api-plan.md, endpoints 5–9).
// Each function returns the `data` part of the API answer ({ success: true, data }).
// A request that fails throws: show the error with getErrorMessage() from ./client.js.

export const getCategories = () => askTogether('categories', '/categories');

// category: { name, type, color, icon } (icon is optional: one emoji)
export async function createCategory(category) {
  const response = await api.post('/categories', category);
  return response.data.data;
}

// changes: any of { name, color, icon } (icon: null removes it; the type cannot be changed)
export async function updateCategory(id, changes) {
  const response = await api.patch(`/categories/${id}`, changes);
  return response.data.data;
}

// Returns { _id } of the deleted category.
export async function deleteCategory(id) {
  const response = await api.delete(`/categories/${id}`);
  return response.data.data;
}
