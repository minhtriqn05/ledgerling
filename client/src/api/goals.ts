import { call } from './call.ts';
import { askTogether } from './together.ts';
import type { BodyOf } from './types.ts';

// The /goals endpoints (docs/api-plan.md, "Goals")

// The ones still to reach first (nearest deadline first), completed goals last, without their history
export const getGoals = () => askTogether('goals', '/goals');

// The goal with its `contributions`, newest first (a negative amount is a withdrawal)
export const getGoal = (id: string) => call('GET /goals/{id}', { path: { id } });

export const createGoal = (body: BodyOf<'POST /goals'>) => call('POST /goals', { body });

// Replaces name, target, deadline and color. The saved amount is not changed.
export const updateGoal = (id: string, body: BodyOf<'PUT /goals/{id}'>) => call('PUT /goals/{id}', { path: { id }, body });

export const deleteGoal = (id: string) => call('DELETE /goals/{id}', { path: { id } });

// A positive amount sets money aside from the wallet (at most what it has available), a negative one takes it back to that
// wallet (at most what the goal holds there). Each one is also a savings line in the expenses.
export const addContribution = (id: string, body: BodyOf<'POST /goals/{id}/contributions'>) =>
  call('POST /goals/{id}/contributions', { path: { id }, body });

export const deleteContribution = (id: string, contributionId: string) =>
  call('DELETE /goals/{id}/contributions/{contributionId}', { path: { id, contributionId } });
