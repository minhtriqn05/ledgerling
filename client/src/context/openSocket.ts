import { io, type Socket } from 'socket.io-client';
import { setSocketId } from '../api/client.ts';
import { onPushChange, pushDevice } from '../utils/pushState.ts';
import type { LiveEvents, Publish } from './SocketContext.tsx';

// How long a closed socket waits before it tries again
export const RETRY_AFTER_CLOSED_MS = 1000;
const RETRY_AFTER_ERROR_MS = 5000;

// What the server says
interface Heard {
  'data:changed': (payload: LiveEvents['data:changed']) => void;
  'notification:new': (payload: LiveEvents['notification:new']) => void;
  'data:position': (payload: { seq: number }) => void;
}
// What this device says
interface Said {
  device: (id: string | null) => void;
}
interface Connection {
  address: string;
  token: string;
  publish: Publish;
  onStatus: (status: 'live' | 'reconnecting') => void;
  onRefused: () => void;
  late?: boolean;
}

// Opens the connection of this token and keeps it open. Returns a function that closes it.
// - publish(event, payload): what the server says, and 'reconnected' (see SocketContext.tsx, which loads this file with the
//   library once the page is on screen).
// - onStatus('live' or 'reconnecting'). onRefused(): the server does not accept the token any more.
// - late: this is not the first try.
export function openSocket({ address, token, publish, onStatus, onRefused, late = false }: Connection) {
  // The number of the last write this device has heard of. The server says everything that came after it, so a connection that
  // was gone for a while makes nobody ask for all numbers again.
  let since: number | undefined;
  const socket: Socket<Heard, Said> = io(address, { auth: (answer) => answer({ token, since }) });
  // A first connection that comes a moment after the first numbers misses nothing: the server says again what has just changed.
  // Any other one may have missed more than that, unless it knows its place.
  let missedSome = late;
  let retry: ReturnType<typeof setTimeout>;

  function tryAgainAfter(ms: number) {
    clearTimeout(retry);
    retry = setTimeout(() => socket.connect(), ms);
  }

  function handleLost() {
    setSocketId(null);
    onStatus('reconnecting');
  }

  // A device on which somebody looks at the app needs no message beside it
  const sayDevice = () => {
    if (socket.connected) socket.emit('device', document.visibilityState === 'visible' ? pushDevice() : null);
  };
  document.addEventListener('visibilitychange', sayDevice);
  const forget = onPushChange(sayDevice);

  socket.on('connect', () => {
    setSocketId(socket.id);
    sayDevice();
    onStatus('live');
    if (missedSome && since === undefined) publish('reconnected');
    missedSome = true;
  });

  socket.on('disconnect', (reason) => {
    handleLost();
    // A lost connection comes back on its own, but after the server closed a socket the client has to ask.
    // The tokens of the user may have just stopped working: the handshake below then answers TOKEN_INVALID.
    // The short wait lets the device that asked for it receive its new token first; that replaces this socket.
    if (reason === 'io server disconnect') tryAgainAfter(RETRY_AFTER_CLOSED_MS);
  });

  socket.on('connect_error', (error) => {
    missedSome = true;
    onStatus('reconnecting');
    // The session ended on another device, by an admin or because the token expired
    if (error.message === 'TOKEN_INVALID') onRefused();
    // Refused by the server for another reason (socket.active is false): it does not try again by itself
    else if (!socket.active) tryAgainAfter(RETRY_AFTER_ERROR_MS);
  });

  // After a gap the server cannot name what changed (core/events/events.ts)
  socket.on('data:changed', (payload) => (payload.resource === 'everything' ? publish('reconnected') : publish('data:changed', payload)));
  socket.on('notification:new', (payload) => publish('notification:new', payload));
  // It has said everything up to here
  socket.on('data:position', ({ seq }) => {
    since = seq;
  });

  return () => {
    clearTimeout(retry);
    document.removeEventListener('visibilitychange', sayDevice);
    forget();
    socket.close();
    handleLost();
  };
}
