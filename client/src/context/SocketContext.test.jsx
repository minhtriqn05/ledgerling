import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setSocketId } from '../api/client.ts';
import { whenIdle } from '../utils/whenIdle.ts';
import { useAuth } from './AuthContext.tsx';
import { RETRY_AFTER_CLOSED_MS } from './openSocket.ts';
import { SocketProvider, useLiveStatus, useSocketEvent } from './SocketContext.tsx';

// A stand-in for the socket: the test plays the server by calling fire()
const sockets = [];
vi.mock('socket.io-client', () => ({
  io: vi.fn((address, options) => {
    const handlers = {};
    const socket = {
      address,
      options,
      id: `socket-${sockets.length + 1}`,
      active: true,
      on: (event, handler) => {
        handlers[event] = handler;
      },
      fire: (event, payload) => handlers[event]?.(payload),
      connected: false,
      connect: vi.fn(),
      emit: vi.fn(),
      close: vi.fn(),
    };
    sockets.push(socket);
    return socket;
  }),
}));
vi.mock('./AuthContext.tsx', () => ({ useAuth: vi.fn() }));
vi.mock('../api/client.ts', () => ({ setSocketId: vi.fn() }));
vi.mock('../utils/whenIdle.ts', () => ({ whenIdle: vi.fn() }));

const expireSession = vi.fn();

// What a socket says about itself when it connects
const introduction = (socket) => {
  let said;
  socket.options.auth((answer) => {
    said = answer;
  });
  return said;
};

function Listener({ onEvent }) {
  useSocketEvent('data:changed', (payload) => onEvent('data:changed', payload));
  useSocketEvent('reconnected', () => onEvent('reconnected'));
  return <span>{useLiveStatus()}</span>;
}

// The socket opens once the code of the connection is there
const codeLoaded = () => act(() => vi.dynamicImportSettled());

async function renderProvider(onEvent = vi.fn()) {
  const view = render(
    <SocketProvider>
      <Listener onEvent={onEvent} />
    </SocketProvider>
  );
  await codeLoaded();
  return view;
}

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', 'http://api.test:4000/api');
  localStorage.setItem('token', 'token-1');
  useAuth.mockReturnValue({ token: 'token-1', expireSession });
  // The browser has nothing else to do
  whenIdle.mockImplementation((run) => {
    run();
    return () => {};
  });
});

afterEach(() => {
  sockets.length = 0;
  vi.clearAllMocks();
  localStorage.clear();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('SocketProvider', () => {
  it('connects to the server (not to /api) with the token', async () => {
    await renderProvider();
    expect(sockets).toHaveLength(1);
    expect(sockets[0].address).toBe('http://api.test:4000');
    expect(introduction(sockets[0])).toEqual({ token: 'token-1' });
  });

  it('does not connect without a token', async () => {
    useAuth.mockReturnValue({ token: null, expireSession });
    await renderProvider();
    expect(sockets).toHaveLength(0);
  });

  it('lets the page on screen come first', async () => {
    let start;
    whenIdle.mockImplementation((run) => {
      start = run;
      return () => {};
    });
    await renderProvider();
    expect(sockets).toHaveLength(0);

    start();
    await codeLoaded();
    expect(sockets).toHaveLength(1);
  });

  it('opens nothing for somebody who logged out before the code was there', async () => {
    const cancel = vi.fn();
    whenIdle.mockImplementation((run) => {
      run();
      return cancel;
    });
    const { unmount } = render(<SocketProvider>{null}</SocketProvider>);
    unmount();
    expect(cancel).toHaveBeenCalledTimes(1);
    await codeLoaded();
    expect(sockets).toHaveLength(0);
  });

  it('names its open socket for the requests of this device, so their changes do not come back to it', async () => {
    await renderProvider();
    act(() => sockets[0].fire('connect'));
    expect(setSocketId).toHaveBeenLastCalledWith('socket-1');
    act(() => sockets[0].fire('disconnect', 'transport close'));
    expect(setSocketId).toHaveBeenLastCalledWith(null);
  });

  it('closes the socket when the component goes away (logout)', async () => {
    const { unmount } = await renderProvider();
    unmount();
    expect(sockets[0].close).toHaveBeenCalled();
  });

  it('opens a new socket for a new token', async () => {
    const { rerender } = await renderProvider();
    useAuth.mockReturnValue({ token: 'token-2', expireSession });
    rerender(
      <SocketProvider>
        <span />
      </SocketProvider>
    );
    await codeLoaded();
    expect(sockets[0].close).toHaveBeenCalled();
    expect(introduction(sockets[1])).toEqual({ token: 'token-2' });
  });

  it('shows the status: connecting at first, live, and reconnecting after losing the connection', async () => {
    await renderProvider();
    expect(screen.getByText('connecting')).toBeInTheDocument();
    act(() => sockets[0].fire('connect'));
    expect(screen.getByText('live')).toBeInTheDocument();
    act(() => sockets[0].fire('disconnect', 'transport close'));
    expect(screen.getByText('reconnecting')).toBeInTheDocument();
  });

  it('says "reconnecting" when the first try fails', async () => {
    await renderProvider();
    act(() => sockets[0].fire('connect_error', new Error('xhr poll error')));
    expect(screen.getByText('reconnecting')).toBeInTheDocument();
  });

  it('passes on the events of the server', async () => {
    const onEvent = vi.fn();
    await renderProvider(onEvent);
    act(() => sockets[0].fire('data:changed', { resource: 'goals' }));
    expect(onEvent).toHaveBeenCalledWith('data:changed', { resource: 'goals' });
  });

  it('says "reconnected" after a lost connection came back, not on the first connection', async () => {
    const onEvent = vi.fn();
    await renderProvider(onEvent);
    act(() => sockets[0].fire('connect'));
    expect(onEvent).not.toHaveBeenCalled();
    act(() => sockets[0].fire('disconnect', 'transport close'));
    act(() => sockets[0].fire('connect'));
    expect(onEvent).toHaveBeenCalledWith('reconnected');
  });

  it('names the last change it has heard of, so the server only says what came after it', async () => {
    const onEvent = vi.fn();
    await renderProvider(onEvent);
    act(() => sockets[0].fire('connect'));
    act(() => sockets[0].fire('data:position', { seq: 7 }));
    act(() => sockets[0].fire('disconnect', 'transport close'));
    expect(introduction(sockets[0])).toEqual({ token: 'token-1', since: 7 });
    act(() => sockets[0].fire('connect'));
    expect(onEvent).not.toHaveBeenCalled();
  });

  it('says "reconnected" when the server cannot name what was missed any more', async () => {
    const onEvent = vi.fn();
    await renderProvider(onEvent);
    act(() => sockets[0].fire('data:changed', { resource: 'everything' }));
    expect(onEvent).toHaveBeenCalledExactlyOnceWith('reconnected');
  });

  it('says it as well when the first try failed: the first numbers are older than usual by then', async () => {
    const onEvent = vi.fn();
    await renderProvider(onEvent);
    act(() => sockets[0].fire('connect_error', new Error('xhr poll error')));
    act(() => sockets[0].fire('connect'));
    expect(onEvent).toHaveBeenCalledWith('reconnected');
  });

  it('shows the Session expired dialog when the server refuses the token of this session', async () => {
    await renderProvider();
    act(() => sockets[0].fire('connect_error', new Error('TOKEN_INVALID')));
    expect(expireSession).toHaveBeenCalledTimes(1);
  });

  it('says nothing when the refused token was already replaced on this device', async () => {
    await renderProvider();
    localStorage.setItem('token', 'token-2');
    act(() => sockets[0].fire('connect_error', new Error('TOKEN_INVALID')));
    expect(expireSession).not.toHaveBeenCalled();
  });

  it('says nothing on a network problem', async () => {
    await renderProvider();
    act(() => sockets[0].fire('connect_error', new Error('xhr poll error')));
    expect(expireSession).not.toHaveBeenCalled();
  });

  it('asks again after the server closed the socket, unless a new token replaced it first', async () => {
    vi.useFakeTimers();
    const { rerender } = await renderProvider();
    act(() => sockets[0].fire('disconnect', 'io server disconnect'));
    act(() => vi.advanceTimersByTime(RETRY_AFTER_CLOSED_MS));
    expect(sockets[0].connect).toHaveBeenCalledTimes(1);

    act(() => sockets[0].fire('disconnect', 'io server disconnect'));
    useAuth.mockReturnValue({ token: 'token-2', expireSession });
    rerender(
      <SocketProvider>
        <span />
      </SocketProvider>
    );
    act(() => vi.advanceTimersByTime(RETRY_AFTER_CLOSED_MS));
    expect(sockets[0].connect).toHaveBeenCalledTimes(1);
  });

  it('tries again later when the server refused the connection for another reason', async () => {
    vi.useFakeTimers();
    await renderProvider();
    // The library gives up by itself after a refusal
    sockets[0].active = false;
    act(() => sockets[0].fire('connect_error', new Error('SERVER_ERROR')));
    expect(sockets[0].connect).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(5000));
    expect(sockets[0].connect).toHaveBeenCalledTimes(1);
    expect(expireSession).not.toHaveBeenCalled();
  });

  it('says which device this is while somebody looks at the app, so that it gets no message beside it', async () => {
    localStorage.setItem('ledgerling.pushDevice', 'device-1');
    const looks = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    await renderProvider();
    sockets[0].connected = true;
    act(() => sockets[0].fire('connect'));
    expect(sockets[0].emit).toHaveBeenLastCalledWith('device', 'device-1');

    looks.mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(sockets[0].emit).toHaveBeenLastCalledWith('device', null);
    looks.mockRestore();
    localStorage.clear();
  });

  it('does nothing without a provider', () => {
    render(<Listener onEvent={vi.fn()} />);
    expect(screen.getByText('connecting')).toBeInTheDocument();
  });
});
