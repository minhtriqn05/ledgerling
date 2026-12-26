import { call } from './call.ts';
import { askTogether } from './together.ts';
import type { BodyOf } from './types.ts';

// The /templates endpoints (docs/api-plan.md, "Templates")

// Oldest first
export const getTemplates = () => askTogether('templates', '/templates');

export const createTemplate = (body: BodyOf<'POST /templates'>) => call('POST /templates', { body });

export const deleteTemplate = (id: string) => call('DELETE /templates/{id}', { path: { id } });
