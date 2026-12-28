import { callForAll } from './call.ts';
import type { AnswerOf, BodyOf, MetaOf } from './types.ts';

// Signing in and out (docs/api-plan.md, "Auth"). The number of unread notifications comes along with each answer.

type SessionAnswer = { data: AnswerOf<'POST /auth/login'>; meta?: MetaOf<'POST /auth/login'> };

const toSession = ({ data, meta }: SessionAnswer) => ({
  ...data,
  unread: meta?.unreadNotifications,
  hasTransactions: meta?.hasTransactions,
});
export type Session = ReturnType<typeof toSession>;

// These three come with a recovery code, which no other answer ever shows
const toFirstSession = (answer: { data: AnswerOf<'POST /auth/register'>; meta?: MetaOf<'POST /auth/register'> }) => ({
  session: toSession(answer),
  recoveryCode: answer.data.recoveryCode,
});
export type FirstSession = ReturnType<typeof toFirstSession>;

export async function register({ name, email, password }: BodyOf<'POST /auth/register'>) {
  return toFirstSession(await callForAll('POST /auth/register', { body: { name, email, password } }));
}

// A forgotten password: with the code that was kept, or with the link of an admin
export async function resetWithCode(body: BodyOf<'POST /auth/reset-password'>) {
  return toFirstSession(await callForAll('POST /auth/reset-password', { body }));
}
export async function resetWithLink(body: BodyOf<'POST /auth/reset-with-link'>) {
  return toFirstSession(await callForAll('POST /auth/reset-with-link', { body }));
}

export async function login({ email, password }: BodyOf<'POST /auth/login'>) {
  return toSession(await callForAll('POST /auth/login', { body: { email, password } }));
}

// "Try the demo": the shared demo account, without a password (503 DEMO_UNAVAILABLE when it was not seeded)
export async function loginDemo() {
  return toSession(await callForAll('POST /auth/demo'));
}

// Who the stored token belongs to (401 when the token no longer works)
export async function getMe() {
  const { data, meta } = await callForAll('GET /auth/me');
  return { user: data, unread: meta?.unreadNotifications };
}
