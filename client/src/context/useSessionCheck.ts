import { useEffect, useEffectEvent, useState } from 'react';
import type { RequestError } from '../api/client.ts';
import { getMe } from '../api/auth.ts';
import { markAllChanged } from '../data/changes.ts';

// The API did not answer: it is asked again after 1, 2, 4, 8, then every 10 seconds
type Me = Awaited<ReturnType<typeof getMe>>;
interface Check {
  known: boolean;
  onAnswer: (me: Me) => void;
  onRefused: () => void;
}

const waitAfter = (tries: number) => Math.min(1000 * 2 ** (tries - 1), 10000);

// On first load: if a token is stored, ask the API who it belongs to. onAnswer({ user, unread }) gets the answer, onRefused()
// runs when the token is no longer good. known: this device knows the person from the last visit, so the app is open
// already and the check goes on behind it.
export function useSessionCheck({ known, onAnswer, onRefused }: Check) {
  const accept = useEffectEvent(onAnswer);
  const refuseToken = useEffectEvent(onRefused);
  // True while nobody can say who the stored token belongs to. Without a token there is nothing to wait for.
  const [loading, setLoading] = useState(() => !known && Boolean(localStorage.getItem('token')));
  // The stored token could not be checked: no answer at all (offline, the free server is down or restarting) or a server
  // error. The token says nothing yet, so it is kept and checked again; ProtectedRoute shows a "waiting" screen meanwhile.
  const [unreachable, setUnreachable] = useState(false);
  const [checked, setChecked] = useState(false);
  const [checkKey, setCheckKey] = useState(0);

  useEffect(() => {
    if (!localStorage.getItem('token')) return undefined;

    let cancelled = false; // StrictMode runs effects twice in dev; ignore the first run's answer
    let timer: ReturnType<typeof setTimeout>;
    let tries = 0;

    function handleAnswer(answer: Me) {
      accept(answer);
      setChecked(true);
      setUnreachable(false);
      // What the open page asked for in the meantime had no answer either
      if (tries > 0) markAllChanged();
    }

    function handleError(error: RequestError) {
      const status = error.response?.status;
      // Invalid, expired or unknown token
      if (status === 401) {
        refuseToken();
        setUnreachable(false);
        return;
      }
      // No answer, or the server failed: the app opens by itself once the server is back. Any other answer (403, 404) is final.
      if (status !== undefined && status < 500) return;
      setUnreachable(true);
      tries += 1;
      timer = setTimeout(check, waitAfter(tries));
    }

    async function check() {
      const token = localStorage.getItem('token');
      // Logged out meanwhile: nothing to check any more
      if (!token) {
        setUnreachable(false);
        setLoading(false);
        return;
      }
      const { answer, error } = await getMe().then((me) => ({ answer: me, error: null }), (failure: RequestError) => ({ answer: null, error: failure }));
      if (cancelled) return;
      // Somebody logged out or signed in while the server was thinking: this answer is about the token before
      if (localStorage.getItem('token') !== token) {
        check();
        return;
      }
      if (error) handleError(error);
      else handleAnswer(answer);
      setLoading(false);
    }
    check();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [checkKey]);

  // "Try again" on the waiting screen: check at once instead of waiting for the next try
  function retryCheck() {
    setCheckKey((key) => key + 1);
  }

  return { loading, checked, unreachable, retryCheck };
}
