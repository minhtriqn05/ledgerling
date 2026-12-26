import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../api/client.js';
import { queryClient } from '../data/queryClient.js';
import { isStarted } from '../data/started.js';
import { emptyDb, store, stored } from '../test/memoryDb.js';
import { reloadPage } from '../utils/leaving.js';
import { SESSION_EXPIRED_EVENT } from '../utils/sessionEvents.js';
import { AuthProvider, useAuth } from './AuthContext.jsx';

vi.mock('../api/client.js', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('idb', () => import('../test/memoryDb.js'));
vi.mock('../utils/leaving.js', async (load) => ({ ...(await load()), reloadPage: vi.fn() }));

let auth;
function Probe() {
  auth = useAuth();
  return <span>{auth.loading ? 'loading' : auth.user?.name ?? 'nobody'}</span>;
}

function renderAuth() {
  return render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );
}

const session = (id) => ({ token: `token-${id}`, user: { _id: id, name: `User ${id}` } });

async function signIn(id = 'a', meta = {}) {
  api.post.mockResolvedValue({ data: { data: session(id), meta } });
  await act(() => auth.login(`${id}@example.com`, 'secret123'));
}

// One answer that the app keeps: in memory for the pages, and its copy on the device (data/storage.js)
function keepWallets() {
  queryClient.setQueryData(['wallets'], ['Cash']);
  store({ hash: 'wallets', key: ['wallets'], data: ['Cash'], at: Date.now() });
}
const keptWallets = () => queryClient.getQueryData(['wallets']);
const numberOnBell = () => queryClient.getQueryData(['unread']);

beforeEach(() => {
  localStorage.clear();
  api.get.mockReset();
  api.post.mockReset();
  emptyDb();
});

afterEach(() => {
  localStorage.clear();
});

// What the last visit of User a left on this device
function rememberA() {
  localStorage.setItem('ledgerling.cacheOwner', 'a');
  localStorage.setItem('token', 'mine');
  queryClient.setQueryData(['me'], session('a').user);
}

describe('the session at start-up', () => {
  it('forgets the token on a 401', async () => {
    localStorage.setItem('token', 'old');
    api.get.mockRejectedValue({ response: { status: 401 } });
    renderAuth();
    await screen.findByText('nobody');
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('keeps the token when the server cannot be reached (offline)', async () => {
    localStorage.setItem('token', 'mine');
    api.get.mockRejectedValue(new Error('Network Error'));
    renderAuth();
    await screen.findByText('nobody');
    expect(localStorage.getItem('token')).toBe('mine');
  });

  it('opens the app at once for somebody this device knows, and asks the API behind it', async () => {
    let answer;
    api.get.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    rememberA();
    renderAuth();
    expect(screen.getByText('User a')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/auth/me');

    // The name was changed on another device
    await act(async () => answer({ data: { data: { _id: 'a', name: 'New name' }, meta: { unreadNotifications: 4 } } }));
    expect(screen.getByText('New name')).toBeInTheDocument();
    expect(numberOnBell()).toBe(4);
  });

  it('says "Session expired" when the token of that person is no longer good, and the page stays behind it', async () => {
    api.get.mockRejectedValue({ response: { status: 401 } });
    rememberA();
    keepWallets();
    renderAuth();
    await waitFor(() => expect(auth.sessionExpired).toBe(true));
    expect(screen.getByText('User a')).toBeInTheDocument();
    expect(localStorage.getItem('token')).toBeNull();
    expect(auth.token).toBeNull();
    await waitFor(() => expect(stored()).toHaveLength(0));

    act(() => auth.endExpiredSession());
    expect(screen.getByText('nobody')).toBeInTheDocument();
    expect(keptWallets()).toBeUndefined();
  });

  it('keeps the answers from now on for a person this device did not know yet: only the token was here', async () => {
    localStorage.setItem('token', 'mine');
    api.get.mockResolvedValue({ data: { data: { _id: 'a', name: 'User a' }, meta: {} } });
    renderAuth();
    await screen.findByText('User a');
    expect(localStorage.getItem('ledgerling.cacheOwner')).toBe('a');
    expect(auth.checked).toBe(true);
  });

  // The answers of the API to the questions about the session, in their order
  function slowAnswers() {
    const waiting = [];
    api.get.mockImplementation(() => new Promise((resolve, reject) => waiting.push({ resolve, reject })));
    return {
      say: (user) => act(async () => waiting.shift().resolve({ data: { data: user, meta: { unreadNotifications: 7 } } })),
      refuse: () => act(async () => waiting.shift().reject({ response: { status: 401 } })),
    };
  }

  it('does not sign a person in again who logged out while the server was thinking', async () => {
    const answers = slowAnswers();
    rememberA();
    renderAuth();
    act(() => auth.logout());
    await answers.say({ _id: 'a', name: 'User a' });
    expect(screen.getByText('nobody')).toBeInTheDocument();
    expect(numberOnBell()).toBeUndefined();
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it('does not take the late answer about one person for the next one, whatever it says', async () => {
    const answers = slowAnswers();
    rememberA();
    renderAuth();
    act(() => auth.logout());
    await signIn('b');
    await answers.refuse();
    expect(screen.getByText('User b')).toBeInTheDocument();
    expect(localStorage.getItem('token')).toBe('token-b');

    // The new token is looked at instead
    await answers.say({ _id: 'b', name: 'New name of b' });
    expect(screen.getByText('New name of b')).toBeInTheDocument();
  });

  it('shows nobody the numbers of a person who is not signed in', () => {
    queryClient.setQueryData(['me'], { _id: 'a', name: 'User a' });
    renderAuth();
    expect(screen.getByText('nobody')).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });
});

describe('a session that expires while the app is open', () => {
  const start = async () => {
    renderAuth();
    await signIn();
  };

  it('keeps the user on screen and raises the flag when the API said 401', async () => {
    await start();
    act(() => window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT)));

    expect(auth.sessionExpired).toBe(true);
    expect(auth.user.name).toBe('User a');
    expect(auth.token).toBeNull(); // this also closes the socket
  });

  it('keeps the numbers on screen behind the dialog, but not their copy on the device', async () => {
    await start();
    keepWallets();
    act(() => window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT)));
    expect(keptWallets()).toEqual(['Cash']);
    await waitFor(() => expect(stored()).toHaveLength(0));

    act(() => auth.endExpiredSession());
    expect(keptWallets()).toBeUndefined();
  });

  it('does the same when the socket heard it first, and then the token is gone', async () => {
    await start();
    act(() => auth.expireSession());

    expect(auth.sessionExpired).toBe(true);
    expect(auth.user.name).toBe('User a');
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('"Log in again" removes the user but keeps the flag, a new login clears it', async () => {
    await start();
    act(() => auth.expireSession());
    act(() => auth.endExpiredSession());
    expect(auth.user).toBeNull();
    expect(auth.sessionExpired).toBe(true);

    await signIn();
    expect(auth.sessionExpired).toBe(false);
  });

  it('a normal log out clears the flag', async () => {
    await start();
    act(() => auth.expireSession());
    act(() => auth.logout());
    expect(auth.sessionExpired).toBe(false);
  });
});

describe('a new token for the same person (a changed password, "log out of all devices")', () => {
  const renewed = { ...session('a'), token: 'new-token' };

  it('takes the place of the old one, and the kept answers stay', async () => {
    renderAuth();
    await signIn();
    keepWallets();
    act(() => auth.renewSession(renewed));
    expect(auth.token).toBe('new-token');
    expect(localStorage.getItem('token')).toBe('new-token');
    expect(keptWallets()).toEqual(['Cash']);
    expect(stored()).toHaveLength(1);
  });

  it('is not used after a log out: the answer came too late', async () => {
    renderAuth();
    await signIn();
    act(() => auth.logout());
    act(() => auth.renewSession(renewed));
    act(() => auth.updateUser({ _id: 'a', name: 'New name' }));
    expect(screen.getByText('nobody')).toBeInTheDocument();
    expect(localStorage.getItem('token')).toBeNull();
    expect(queryClient.getQueryData(['me'])).toBeUndefined();
  });

  it('is not used either when somebody else has signed in meanwhile', async () => {
    renderAuth();
    await signIn('a');
    act(() => auth.logout());
    await signIn('b');
    act(() => auth.renewSession(renewed));
    expect(screen.getByText('User b')).toBeInTheDocument();
    expect(localStorage.getItem('token')).toBe('token-b');
  });
});

describe('another tab of the browser', () => {
  // The other tab writes the owner first, then the token, and this one hears of it
  function anotherTab(change) {
    change();
    return act(async () => window.dispatchEvent(new StorageEvent('storage', { key: 'token' })));
  }
  const start = async () => {
    renderAuth();
    await signIn();
    keepWallets();
  };

  it('logs out: this one closes too, with everything it knew', async () => {
    await start();
    await anotherTab(() => {
      localStorage.removeItem('ledgerling.cacheOwner');
      localStorage.removeItem('token');
    });
    expect(screen.getByText('nobody')).toBeInTheDocument();
    expect(auth.sessionExpired).toBe(false);
    expect(keptWallets()).toBeUndefined();
  });

  it('hears that the session expired: this one says so too', async () => {
    await start();
    await anotherTab(() => localStorage.removeItem('token'));
    expect(auth.sessionExpired).toBe(true);
    expect(screen.getByText('User a')).toBeInTheDocument();
  });

  it('gets a new token for the same person: this one goes on with it, and asks for its numbers again', async () => {
    await start();
    await anotherTab(() => localStorage.removeItem('token'));
    await anotherTab(() => localStorage.setItem('token', 'new-token'));
    expect(auth.token).toBe('new-token');
    expect(auth.sessionExpired).toBe(false);
    expect(keptWallets()).toEqual(['Cash']);
    expect(queryClient.getQueryState(['wallets']).isInvalidated).toBe(true);
  });

  it('signs in as somebody else: this one starts again', async () => {
    await start();
    await anotherTab(() => {
      localStorage.setItem('ledgerling.cacheOwner', 'b');
      localStorage.setItem('token', 'token-b');
    });
    expect(reloadPage).toHaveBeenCalledTimes(1);
    expect(auth.token).toBe('token-a');
  });
});

describe('two sign-ins at the same time', () => {
  it('the one that was asked for last counts, whichever answer comes first', async () => {
    const answers = [];
    api.post.mockImplementation(() => new Promise((resolve) => answers.push(resolve)));
    const answer = (number, id) => act(async () => answers[number]({ data: { data: session(id), meta: {} } }));
    renderAuth();
    const demo = auth.loginAsDemo(); // the free server wakes up
    const login = auth.login('a@example.com', 'secret123');

    await answer(1, 'a');
    await answer(0, 'demo');
    expect(await demo).toBe(false);
    expect(await login).toBe(true);
    expect(screen.getByText('User a')).toBeInTheDocument();
    expect(localStorage.getItem('token')).toBe('token-a');
  });
});

describe('what signing in says about the account', () => {
  it('is kept: whether it has a transaction', async () => {
    renderAuth();
    await signIn('a', { unreadNotifications: 0, hasTransactions: false });
    expect(isStarted()).toBe(false);
    act(() => auth.logout());
    expect(isStarted()).toBe(true);
  });

  it('counts as an account in use when the API does not say it yet', async () => {
    renderAuth();
    await signIn('a', { unreadNotifications: 0 });
    expect(isStarted()).toBe(true);
  });
});

describe('the kept answers of the API', () => {
  it('are deleted on logout', async () => {
    renderAuth();
    await signIn();
    keepWallets();
    act(() => auth.logout());
    expect(keptWallets()).toBeUndefined();
    await waitFor(() => expect(stored()).toHaveLength(0));
  });

  it('are deleted when another account signs in', async () => {
    renderAuth();
    await signIn('a');
    keepWallets();
    await signIn('b', { unreadNotifications: 2 });
    expect(keptWallets()).toBeUndefined();
    expect(numberOnBell()).toBe(2);
    expect(localStorage.getItem('ledgerling.cacheOwner')).toBe('b');
    await waitFor(() => expect(stored()).toHaveLength(0));
  });
});
