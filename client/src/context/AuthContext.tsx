import { createContext, useContext, useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import type { AnswerOf } from '../api/types.ts';
import { markAllChanged } from '../data/changes.ts';
import { keepUnread } from '../data/notifications.ts';
import { answersOwner, keepAnswersOf } from '../data/storage.ts';
import { sendHeld } from '../outbox/sender.ts';
import { reloadPage } from '../utils/leaving.ts';
import { silencePush } from '../utils/silencePush.ts';
import { demoWaits } from './demoWaits.ts';
import { useSessionCheck } from './useSessionCheck.ts';
import { useSignIn } from './useSignIn.ts';
import { useStoredSession } from './useStoredSession.ts';
import { useTokenChanges } from './useTokenChanges.ts';

// The page was loaded again while the demo waited for the server: it opens once more, on the page it was on. Answers whether that is
// still to come.
function useDemoAgain(open: () => Promise<boolean>) {
  const [isComing, setIsComing] = useState(demoWaits);
  const openAgain = useEffectEvent(() => void open().catch(() => {}).finally(() => setIsComing(false)));
  useEffect(() => {
    if (demoWaits()) openAgain();
  }, []);
  return isComing;
}

// Holds the signed-in user and the JWT for the whole app.
type AuthValue = ReturnType<typeof useAuthValue>;
const AuthContext = createContext<AuthValue | null>(null);

function useAuthValue() {
  const { token, user, sessionExpired, updateUser, enter, save, takeToken, expire, clear, end } = useStoredSession();
  const waysIn = useSignIn({ save, enter, leave: expire });
  const demoIsComing = useDemoAgain(waysIn.loginAsDemo);

  // The socket (SocketContext.tsx) or the first question about the token heard that it stopped working
  function expireSession() {
    localStorage.removeItem('token');
    expire();
  }

  // Another tab gave this browser a new token. What this tab shows can belong to the person before.
  function handleToken(newToken: string, userId: string | null) {
    if (newToken === token) return;
    if (user && user._id !== userId) {
      reloadPage();
      return;
    }
    takeToken(newToken);
    markAllChanged();
  }
  useTokenChanges({ onToken: handleToken, onRefused: () => user && expire(), onLogout: end });

  const { loading, checked, unreachable, retryCheck } = useSessionCheck({
    known: user !== null,
    onAnswer(session) {
      keepAnswersOf(session.user._id);
      updateUser(session.user);
      keepUnread(session.unread);
    },
    // For somebody this device knows the app is open already, perhaps with half an expense typed in
    onRefused: () => (user ? expireSession() : clear()),
  });

  // A changed password and "log out of all devices" end every session, and the API sends this device a new token. Somebody
  // who has logged out before that answer came stays logged out.
  function renewSession(session: AnswerOf<'POST /auth/logout-all'>) {
    if (answersOwner() === session.user._id) save(session);
  }

  function logout() {
    sendHeld();
    silencePush().catch(() => {});
    end();
  }

  return {
    user,
    token,
    loading: loading || demoIsComing,
    // The API has said who the stored token belongs to. Before that, user is the person this device remembers.
    checked,
    ...waysIn,
    logout,
    updateUser,
    renewSession,
    sessionExpired,
    expireSession,
    // "Log in again" in the dialog: the user goes, sessionExpired stays, so ProtectedRoute remembers this page in state.from
    endExpiredSession: clear,
    unreachable,
    retryCheck,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  return <AuthContext.Provider value={useAuthValue()}>{children}</AuthContext.Provider>;
}

// Usage: const { user, login, logout } = useAuth();
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}

// The first day of the week chosen in Settings: 'monday' (default) or 'sunday'.
// Unlike useAuth it works without a provider (it answers 'monday'), so a unit test of one component needs no setup.
export function useWeekStart() {
  const context = useContext(AuthContext);
  return context?.user?.preferences?.weekStartsOn === 'sunday' ? 'sunday' : 'monday';
}
