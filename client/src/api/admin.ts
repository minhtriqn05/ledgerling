import { call, callForAll } from './call.ts';
import type { AdminUser } from './types.ts';

// The /admin endpoints (docs/api-plan.md, "Admin"). They answer 403 for everyone who is not an admin.

export const getAdminStats = () => call('GET /admin/stats');

export interface AdminUsersOptions {
  q?: string; // a part of the name or the email
  page?: number;
}

export async function getAdminUsers({ q = '', page = 1 }: AdminUsersOptions = {}) {
  const { data, meta } = await callForAll('GET /admin/users', { query: { q: q || undefined, page } });
  return { users: data, meta };
}

export const setUserStatus = (id: string, status: AdminUser['status']) => call('PATCH /admin/users/{id}/status', { path: { id }, body: { status } });
