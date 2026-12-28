// A session goes on for as long as the app is used: when the token of a request is older than a day, the answer brings another one
// (server/src/core/auth/requireAuth.ts). It takes the place of the one it was given for, and of no other: somebody may have logged
// out, or in as somebody else, while the answer was on its way.
export function takeNewToken(headers: Headers, token: string | null) {
  const next = headers.get('X-New-Token');
  if (next && token && localStorage.getItem('token') === token) localStorage.setItem('token', next);
}
