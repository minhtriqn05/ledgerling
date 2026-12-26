import api from './client.js';

// Signing in and out (see docs/api-plan.md, "Auth").

// The API sends the number of unread notifications along (an older API does not: undefined)
const unreadIn = ({ meta }) => meta?.unreadNotifications;

// Each of the next three returns { token, user, unread, hasTransactions }.
const toSession = ({ data }) => ({ ...data.data, unread: unreadIn(data), hasTransactions: data.meta?.hasTransactions });

export async function register({ name, email, password }) {
  return toSession(await api.post('/auth/register', { name, email, password }));
}

export async function login({ email, password }) {
  return toSession(await api.post('/auth/login', { email, password }));
}

// "Try the demo": the shared demo account, without a password (503 DEMO_UNAVAILABLE when it was not seeded)
export async function loginDemo() {
  return toSession(await api.post('/auth/demo'));
}

// Who the stored token belongs to: { user, unread } (401 when the token no longer works)
export async function getMe() {
  const { data } = await api.get('/auth/me');
  return { user: data.data, unread: unreadIn(data) };
}
