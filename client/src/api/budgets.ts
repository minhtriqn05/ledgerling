import { call } from './call.ts';
import { askTogether } from './together.ts';
import type { BodyOf } from './types.ts';

// The /budgets endpoints (docs/api-plan.md, "Budgets"). A month is 'YYYY-MM'.

export const getBudgets = (month?: string) => askTogether('budgets', '/budgets', month ? { month } : {});

export const createBudget = (body: BodyOf<'POST /budgets'>) => call('POST /budgets', { body });

// Categories that already have a budget in toMonth are skipped
export const copyBudgets = (fromMonth: string, toMonth: string) => call('POST /budgets/copy', { body: { fromMonth, toMonth } });

// Only the amount can change. version: from seenVersion() in versions.ts
export const updateBudget = (id: string, body: BodyOf<'PATCH /budgets/{id}'>) => call('PATCH /budgets/{id}', { path: { id }, body });

export const deleteBudget = (id: string) => call('DELETE /budgets/{id}', { path: { id } });
