import { useRef } from 'react';
import { login, loginDemo, register } from '../api/auth.js';

// The three ways in. Each throws when the API answers with an error, so the page can show the message.
// "Try the demo" opens the shared demo account (503 when it has not been seeded on that server). Its answer can take a minute
// while the free server wakes up, so there is no time limit, and somebody can log in with their own account meanwhile: only
// what was asked for last signs in. The answer of each function is whether it did.
export function useSignIn(save) {
  const lastAsked = useRef(null);

  async function signIn(request) {
    lastAsked.current = request;
    const session = await request;
    if (lastAsked.current !== request) return false;
    save(session);
    return true;
  }

  return {
    login: (email, password) => signIn(login({ email, password })),
    loginAsDemo: () => signIn(loginDemo()),
    register: (name, email, password) => signIn(register({ name, email, password })),
  };
}
