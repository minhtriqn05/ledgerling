import { createContext, useContext } from 'react';
import { markAllChanged } from '../data/changes.js';
import { deleteWaiting } from '../data/deletions.js';
import { keepUnread } from '../data/notifications.js';
import { answersOwner, keepAnswersOf } from '../data/storage.js';
import { reloadPage } from '../utils/leaving.js';
import { useSessionCheck } from './useSessionCheck.js';
import { useSignIn } from './useSignIn.js';
import { useStoredSession } from './useStoredSession.js';
import { useTokenChanges } from './useTokenChanges.js';

// Holds the signed-in user and the JWT for the whole app.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { token, user, sessionExpired, updateUser, save, takeToken, expire, clear, end } = useStoredSession();
  const { login, loginAsDemo, register } = useSignIn(save);

  // The socket (SocketContext.jsx) or the first question about the token heard that it stopped working
  function expireSession() {
    localStorage.removeItem('token');
    expire();
  }

  // Another tab gave this browser a new token. What this tab shows can belong to the person before.
  function handleToken(newToken, userId) {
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
  function renewSession(session) {
    if (answersOwner() === session.user._id) save(session);
  }

  function logout() {
    deleteWaiting();
    end();
  }

  const value = {
    user,
    token,
    loading,
    // The API has said who the stored token belongs to. Before that, user is the person this device remembers.
    checked,
    login,
    loginAsDemo,
    register,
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

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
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
