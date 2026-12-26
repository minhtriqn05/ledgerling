import { createContext, useCallback, useContext, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { whenIdle } from '../utils/whenIdle.js';
import { useAuth } from './AuthContext.jsx';

// The real-time connection of a signed-in device (the server side is services/realtimeService.js).
// AppLayout holds this provider, so the socket exists exactly as long as somebody is signed in.
// A new token (after "log out of all devices" on this device) means a new socket.
//
// Pages do not touch the socket, they subscribe to what it hears:
//   useSocketEvent('notification:new', handler)   any event of the server
//   useSocketEvent('reconnected', handler)        there again, or later than usual: events may have been missed
//   useLiveStatus()                               'connecting' at first, then 'live' or 'reconnecting'
// Without a provider (a unit test of one page) these simply do nothing.

const SocketContext = createContext(null);

// The library behind the connection. When it could not be downloaded, it is tried again after this time.
const downloadCode = () => import('./openSocket.js');
const LOAD_AGAIN_AFTER_MS = 5000;

// VITE_API_URL ends in /api; the socket connects to the server itself
function serverAddress() {
  try {
    return new URL(import.meta.env.VITE_API_URL).origin;
  } catch {
    return null;
  }
}

export function SocketProvider({ children }) {
  const { token, expireSession } = useAuth();
  const [status, setStatus] = useState('connecting');
  const listeners = useRef(new Map()); // event name -> Set of handlers
  // The server refuses the token: the "Session expired" dialog shows, unless a new token is here already
  const refuse = useEffectEvent((refused) => {
    if (localStorage.getItem('token') === refused) expireSession();
  });

  const subscribe = useCallback((event, handler) => {
    if (!listeners.current.has(event)) listeners.current.set(event, new Set());
    const handlers = listeners.current.get(event);
    handlers.add(handler);
    return () => handlers.delete(handler);
  }, []);

  useEffect(() => {
    const address = serverAddress();
    if (!token || !address) return undefined;

    const publish = (event, payload) => listeners.current.get(event)?.forEach((handler) => handler(payload));
    let left = false;
    let late = false;
    let close = null;
    let timer = null;

    function open({ openSocket }) {
      if (left) return;
      close = openSocket({ address, token, publish, onStatus: setStatus, onRefused: () => refuse(token), late });
    }
    function load() {
      downloadCode().then(open, () => {
        if (left) return;
        late = true;
        setStatus('reconnecting');
        timer = setTimeout(load, LOAD_AGAIN_AFTER_MS);
      });
    }
    // The page on screen comes first
    const cancel = whenIdle(load);

    return () => {
      left = true;
      cancel();
      clearTimeout(timer);
      close?.();
    };
  }, [token]);

  const value = useMemo(() => ({ status, subscribe }), [status, subscribe]);
  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

// Calls handler(payload) for every such event while the component is on screen. The handler may be a new function on every render.
export function useSocketEvent(event, handler) {
  const subscribe = useContext(SocketContext)?.subscribe;
  const handle = useEffectEvent(handler);

  useEffect(() => {
    if (!subscribe) return undefined;
    return subscribe(event, (payload) => handle(payload));
  }, [subscribe, event]);
}

export function useLiveStatus() {
  return useContext(SocketContext)?.status ?? 'connecting';
}
