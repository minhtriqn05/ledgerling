import { createContext, useCallback, useContext, useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Notification } from '../api/types.ts';
import { whenIdle } from '../utils/whenIdle.ts';
import { useAuth } from './AuthContext.tsx';

// The real-time connection of a signed-in device (the server side is services/realtimeService.ts).
// AppLayout holds this provider, so the socket exists exactly as long as somebody is signed in.
// A new token (after "log out of all devices" on this device) means a new socket.
//
// Pages do not touch the socket, they subscribe to what it hears:
//   useSocketEvent('notification:new', handler)   any event of the server
//   useSocketEvent('reconnected', handler)        there again, or later than usual: events may have been missed
//   useLiveStatus()                               'connecting' at first, then 'live' or 'reconnecting'
// Without a provider (a unit test of one page) these simply do nothing.

// What each event brings along
export interface LiveEvents {
  'data:changed': { resource: string };
  'notification:new': Notification;
  reconnected: undefined;
}
export type LiveEvent = keyof LiveEvents;
export type Publish = <Name extends LiveEvent>(event: Name, ...payload: LiveEvents[Name] extends undefined ? [] : [LiveEvents[Name]]) => void;
export type LiveStatus = 'connecting' | 'live' | 'reconnecting';
type Handler = (payload: never) => void;
interface SocketValue {
  status: LiveStatus;
  subscribe: (event: LiveEvent, handler: Handler) => () => void;
}

const SocketContext = createContext<SocketValue | null>(null);

// The library behind the connection. When it could not be downloaded, it is tried again after this time.
const downloadCode = () => import('./openSocket.ts');
const LOAD_AGAIN_AFTER_MS = 5000;

// VITE_API_URL ends in /api; the socket connects to the server itself
function serverAddress() {
  try {
    return new URL(import.meta.env.VITE_API_URL).origin;
  } catch {
    return null;
  }
}

export function SocketProvider({ children }: { children: ReactNode }) {
  const { token, expireSession } = useAuth();
  const [status, setStatus] = useState<LiveStatus>('connecting');
  const listeners = useRef(new Map<LiveEvent, Set<Handler>>()); // event name -> Set of handlers
  // The server refuses the token: the "Session expired" dialog shows, unless a new token is here already
  const refuse = useEffectEvent((refused: string) => {
    if (localStorage.getItem('token') === refused) expireSession();
  });

  const subscribe = useCallback((event: LiveEvent, handler: Handler) => {
    const handlers = listeners.current.get(event) ?? new Set();
    listeners.current.set(event, handlers);
    handlers.add(handler);
    return () => void handlers.delete(handler);
  }, []);

  useEffect(() => {
    const address = serverAddress();
    if (!token || !address) return undefined;

    const publish: Publish = (event, ...[payload]) => listeners.current.get(event)?.forEach((handler) => handler(payload as never));
    let left = false;
    let late = false;
    let close: (() => void) | null = null;
    let timer: ReturnType<typeof setTimeout>;

    function open({ openSocket }: Awaited<ReturnType<typeof downloadCode>>) {
      if (left || !token || !address) return;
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
export function useSocketEvent<Name extends LiveEvent>(event: Name, handler: (payload: LiveEvents[Name]) => void) {
  const subscribe = useContext(SocketContext)?.subscribe;
  const handle = useEffectEvent(handler);

  useEffect(() => {
    if (!subscribe) return undefined;
    return subscribe(event, (payload: LiveEvents[Name]) => handle(payload));
  }, [subscribe, event]);
}

export function useLiveStatus() {
  return useContext(SocketContext)?.status ?? 'connecting';
}
