import { useCallback, useState } from 'react';
import type { Session } from '../api/auth.ts';
import type { User } from '../api/types.ts';
import { leaveDeletions } from '../data/deletions.ts';
import { keepUnread } from '../data/notifications.ts';
import { queryClient } from '../data/queryClient.ts';
import { keepStarted } from '../data/started.ts';
import { answersOwner, forgetAnswers, forgetCopy, keepAnswersOf } from '../data/storage.ts';
import { dropDrafts } from '../utils/drafts.ts';

// The user is one of the kept answers (data/storage.ts): the next visit then opens the app at once, before the API has said
// who the token belongs to
const KEY = ['me'];
const keptUser = () => (localStorage.getItem('token') ? (queryClient.getQueryData<User>(KEY) ?? null) : null);

// The signed-in user and the token, as this device knows them.
// The token is also kept in localStorage (a choice of the project brief) so the session survives a page refresh;
// api/client.ts reads it from there to send the Authorization header.
export function useStoredSession() {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [user, setUser] = useState(keptUser);
  // The API refused the token while the app was open. The user stays, so the page stays behind the "Session expired"
  // dialog; this also tells ProtectedRoute to go to /login (and come back here) instead of the landing page.
  const [sessionExpired, setSessionExpired] = useState(false);

  // Puts a fresh copy of the user in place (e.g. after the settings changed), without touching the token. The answer can come
  // after that person has logged out: then it changes nothing, or the app would open again.
  const updateUser = useCallback((changed: User) => {
    if (answersOwner() !== changed._id) return;
    queryClient.setQueryData(KEY, changed);
    setUser(changed);
  }, []);

  function takeToken(newToken: string) {
    setToken(newToken);
    setSessionExpired(false);
  }

  function save(session: Pick<Session, 'token' | 'user'> & Partial<Session>) {
    keepAnswersOf(session.user._id);
    localStorage.setItem('token', session.token);
    takeToken(session.token);
    updateUser(session.user);
    keepUnread(session.unread);
    keepStarted(session.hasTransactions);
  }

  // The token is no longer good, and gone from the device already. Without it the socket closes too.
  function expire() {
    void forgetCopy();
    setToken(null);
    setSessionExpired(true);
  }

  // The user goes. The token is the last thing: that is when the other tabs look who is still signed in (useTokenChanges.ts).
  function clear() {
    leaveDeletions();
    void forgetAnswers();
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
  }

  // A log out, without a trace of a session that expired before
  function end() {
    dropDrafts();
    clear();
    setSessionExpired(false);
  }

  return { token, user, sessionExpired, updateUser, save, takeToken, expire, clear, end };
}
