import { useEffect, useEffectEvent } from 'react';
import { answersOwner } from '../data/storage.js';
import { SESSION_EXPIRED_EVENT } from '../utils/sessionEvents.js';

// The token in localStorage also changes without AuthContext: a request that is refused takes it away (api/client.js), and
// all tabs of the browser share it.
// - onToken(token, userId): somebody signed in in another tab, or this person got a new token there (a changed password)
// - onRefused(): the API does not accept the token any more, and it is gone
// - onLogout(): the person logged out in another tab
export function useTokenChanges({ onToken, onRefused, onLogout }) {
  const handleRefused = useEffectEvent(onRefused);
  // What counts is what is there now: a tab that sleeps in the background hears of a change late. The other tab changed the
  // owner of the answers before the token (useStoredSession.js), and an owner without a token is a session that expired.
  const handleOtherTab = useEffectEvent(({ key }) => {
    if (key !== 'token') return;
    const token = localStorage.getItem('token');
    const owner = answersOwner();
    if (token) onToken(token, owner);
    else if (owner) onRefused();
    else onLogout();
  });

  useEffect(() => {
    const refused = () => handleRefused();
    const changed = (event) => handleOtherTab(event);
    window.addEventListener(SESSION_EXPIRED_EVENT, refused);
    window.addEventListener('storage', changed);
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, refused);
      window.removeEventListener('storage', changed);
    };
  }, []);
}
