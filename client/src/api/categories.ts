import { call } from './call.ts';
import { askTogether } from './together.ts';
import type { BodyOf } from './types.ts';

// The /categories endpoints (docs/api-plan.md, "Categories")

export const getCategories = () => askTogether('categories', '/categories');

export const createCategory = (body: BodyOf<'POST /categories'>) => call('POST /categories', { body });

// The type cannot be changed; icon: null removes the icon
export const updateCategory = (id: string, body: BodyOf<'PATCH /categories/{id}'>) => call('PATCH /categories/{id}', { path: { id }, body });

export const deleteCategory = (id: string) => call('DELETE /categories/{id}', { path: { id } });
