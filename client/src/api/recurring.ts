import { call } from './call.ts';
import type { BodyOf } from './types.ts';

// The /recurring endpoints (docs/api-plan.md, "Recurring transactions"). The dates are 'YYYY-MM-DD'.

// Active ones first
export const getRecurringRules = () => call('GET /recurring');

export const createRecurringRule = (body: BodyOf<'POST /recurring'>) => call('POST /recurring', { body });

// Replaces the whole rule
export const updateRecurringRule = (id: string, body: BodyOf<'PUT /recurring/{id}'>) => call('PUT /recurring/{id}', { path: { id }, body });

export const toggleRecurringRule = (id: string, active: boolean) => call('PATCH /recurring/{id}/toggle', { path: { id }, body: { active } });

// The transactions it created are kept
export const deleteRecurringRule = (id: string) => call('DELETE /recurring/{id}', { path: { id } });
