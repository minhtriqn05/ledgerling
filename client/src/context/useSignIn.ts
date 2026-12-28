import { useRef } from 'react';
import { login, loginDemo, register, resetWithCode, resetWithLink, type FirstSession, type Session } from '../api/auth.ts';
import type { PackedDemo } from '../demo/packedDemo.ts';
import { within } from '../utils/within.ts';

interface Doors {
  save: (session: Session) => void;
  enter: (demo: PackedDemo) => void;
  leave: () => void;
}

// A server that is awake answers sooner than this
const AWAKE_MS = 500;
const loadEarlyDemo = () => import('./earlyDemo.ts');

// Somebody is in, but has a code to keep first: the app opens when they say that they have it
export interface NewCode {
  recoveryCode: string;
  email: string;
  enter: () => void;
}

// The ways in. Each throws when the API answers with an error, so the page can show the message.
// "Try the demo" opens the shared demo account (503 when it has not been seeded on that server). The free server needs up to a
// minute to wake up, so the demo then opens with packed numbers (earlyDemo.ts). Where that is not possible there is no time limit,
// and somebody can log in with their own account meanwhile: only what was asked for last signs in. The answer of each function is
// whether it did.
export function useSignIn(doors: Doors) {
  const lastAsked = useRef<Promise<unknown>>(null);

  async function enterWith(request: Promise<Session>) {
    const session = await request;
    if (lastAsked.current !== request) return false;
    doors.save(session);
    return true;
  }
  function signIn(request: Promise<Session>) {
    lastAsked.current = request;
    return enterWith(request);
  }

  async function openLater(request: Promise<FirstSession>): Promise<NewCode> {
    lastAsked.current = request;
    const { session, recoveryCode } = await request;
    return { recoveryCode, email: session.user.email, enter: () => doors.save(session) };
  }

  async function loginAsDemo() {
    const request = loginDemo();
    lastAsked.current = request;
    if (!(await within(AWAKE_MS, request))) {
      const early = await loadEarlyDemo().catch(() => null);
      if (await early?.openEarlyDemo(request, () => lastAsked.current === request, doors)) return true;
    }
    return enterWith(request);
  }

  return {
    login: (email: string, password: string) => signIn(login({ email, password })),
    loginAsDemo,
    register: (name: string, email: string, password: string) => openLater(register({ name, email, password })),
    resetWithCode: (email: string, code: string, newPassword: string) => openLater(resetWithCode({ email, code, newPassword })),
    resetWithLink: (token: string, newPassword: string) => openLater(resetWithLink({ token, newPassword })),
  };
}
