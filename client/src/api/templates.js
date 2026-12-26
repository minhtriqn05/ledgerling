import api from './client.js';
import { askTogether } from './together.js';

// Calls to the /templates endpoints (docs/api-plan.md, endpoints 39–43).
// Each function returns the `data` part of the API answer ({ success: true, data }).
// A request that fails throws: show the error with getErrorMessage() from ./client.js.

// Returns the templates, oldest first. Each has a `category` ({ _id, name, color, icon, type }).
export const getTemplates = () => askTogether('templates', '/templates');

// template: { name, categoryId, amount, note }
export async function createTemplate(template) {
  const response = await api.post('/templates', template);
  return response.data.data;
}

// Returns { _id } of the deleted template.
export async function deleteTemplate(id) {
  const response = await api.delete(`/templates/${id}`);
  return response.data.data;
}
