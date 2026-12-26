import { useEffect, useEffectEvent, useRef } from 'react';
import { DATA_CHANGED_EVENT } from '../api/client.js';
import { useLiveStatus, useSocketEvent } from '../context/SocketContext.jsx';
import { useDaytime } from '../hooks/useDaytime.js';
import { markAllChanged, markChanged } from './changes.js';
import { showUnread } from './notifications.js';
import { queryClient, setLive } from './queryClient.js';

export const QUIET_MS = 300;
export const TRY_AGAIN_MS = 10 * 1000;

// Nobody looks at a tab in the background: what it has heard waits there
function handOver(names, handle) {
  if (names.size === 0 || document.visibilityState !== 'visible') return;
  handle([...names]);
  names.clear();
}

// Several names that come one after another (a CSV import, a bulk delete) give one round of questions, after a short quiet
// moment, or when the tab is looked at again. A timer that is still running when the app closes has nothing to do any more.
function useCollected(handle) {
  const names = useRef(new Set());
  const timer = useRef(null);

  useEffect(() => {
    const whenSeen = () => handOver(names.current, handle);
    document.addEventListener('visibilitychange', whenSeen);
    return () => {
      document.removeEventListener('visibilitychange', whenSeen);
      clearTimeout(timer.current);
    };
  }, [handle]);

  return function collect(name) {
    names.current.add(name);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => handOver(names.current, handle), QUIET_MS);
  };
}

// Vietnam started a new day while the app was open: a rule that is due and the open month are other ones
function useNewDay(handle) {
  const [day] = useDaytime().split(' ');
  const last = useRef(day);
  const onNewDay = useEffectEvent(handle);

  useEffect(() => {
    if (last.current === day) return;
    last.current = day;
    onNewDay();
  }, [day]);
}

// Old numbers whose newer ones did not come: one timer for all of them, because the parts of a page that are asked for in the
// same moment share one request (api/together.js)
const isBehind = ({ state }) => state.status === 'error' && state.data !== undefined;

function useTryAgain() {
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      queryClient.refetchQueries({ type: 'active', fetchStatus: 'idle', predicate: isBehind });
    }, TRY_AGAIN_MS);
    return () => clearInterval(timer);
  }, []);
}

// Keeps the kept answers in step with the API, for the whole app: what changed is asked for again, at once when it is on
// screen. It hears of a change
// - of this device: the answer to a write says what it changed (api/client.js);
// - of another device, and of the server itself (a rule that was due): the socket says it;
// - that it may have missed: the connection was lost and is back, so everything counts as changed.
export function useLiveAnswers() {
  const live = useLiveStatus() === 'live';
  useEffect(() => {
    setLive(live);
    return () => setLive(false);
  }, [live]);

  useEffect(() => {
    const handleWrite = ({ detail }) => markChanged(detail.resources);
    window.addEventListener(DATA_CHANGED_EVENT, handleWrite);
    return () => window.removeEventListener(DATA_CHANGED_EVENT, handleWrite);
  }, []);

  const collect = useCollected(markChanged);
  useSocketEvent('data:changed', ({ resource }) => collect(resource));
  useSocketEvent('reconnected', markAllChanged);
  useSocketEvent('notification:new', () => showUnread((count) => count + 1));
  useNewDay(markAllChanged);
  useTryAgain();
}
