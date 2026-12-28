import { call, callForAll } from './call.ts';
import type { AdminUser, BodyOf } from './types.ts';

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

// Logged out of every device
export const signOutUser = (id: string) => call('POST /admin/users/{id}/logout', { path: { id } });

// The three below ask for the password of the admin once more
export const makeResetLink = (id: string, password: string) => call('POST /admin/users/{id}/reset-link', { path: { id }, body: { password } });
export const setUserRole = (id: string, role: AdminUser['role'], password: string) =>
  call('PATCH /admin/users/{id}/role', { path: { id }, body: { role, password } });
export const deleteUser = (id: string, password: string) => call('DELETE /admin/users/{id}', { path: { id }, body: { password } });

// The site as a whole
export const getAdminSite = () => call('GET /admin/site');
export const openRegistration = (registrationOpen: boolean) => call('PATCH /admin/site', { body: { registrationOpen } });
export const announce = (message: BodyOf<'POST /admin/announcements'>) => call('POST /admin/announcements', { body: message });
export const refreshDemo = () => call('POST /admin/demo');

export async function getAdminLog(page: number) {
  const { data, meta } = await callForAll('GET /admin/log', { query: { page } });
  return { entries: data, meta };
}
