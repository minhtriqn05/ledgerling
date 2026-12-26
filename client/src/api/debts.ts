import { call } from './call.ts';
import { askTogether } from './together.ts';
import type { BodyOf } from './types.ts';

// The /debts endpoints (docs/api-plan.md, "Debts"). A debt is paid back with createTransaction() (a Trả nợ or Thu nợ category
// and the debtId), not here.

// Open ones first
export const getDebts = () => askTogether('debts', '/debts');

// The debt with its `history`: every transaction of it, newest first
export const getDebt = (id: string) => call('GET /debts/{id}', { path: { id } });

export const createDebt = (body: BodyOf<'POST /debts'>) => call('POST /debts', { body });

// The kind cannot change
export const updateDebt = (id: string, body: BodyOf<'PATCH /debts/{id}'>) => call('PATCH /debts/{id}', { path: { id }, body });

// Every transaction of the debt goes with it
export const deleteDebt = (id: string) => call('DELETE /debts/{id}', { path: { id } });
