import { act, render } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../api/client.ts';
import { keepUnread } from '../data/notifications.ts';
import { navItems } from './navItems.ts';
import { getAppReady, getPageReady, layouts, loadFirstPage, pages, publicPages } from './pages.ts';

// Every request of the app goes through this one, so it tells what a page asks
vi.mock('../api/client.ts', async (importOriginal) => ({ ...(await importOriginal()), default: { get: vi.fn() } }));
vi.mock('../context/AuthContext.tsx', () => ({
  useAuth: () => ({ user: { _id: 'me', name: 'Boss', role: 'admin', email: 'boss@example.com' }, updateUser: () => {} }),
  useWeekStart: () => 'monday',
}));
vi.mock('../context/ToastContext.tsx', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));
vi.mock('../context/ThemeContext.tsx', () => ({ useTheme: () => ({ theme: 'dark', setTheme: vi.fn() }) }));

const asked = () => api.get.mock.calls.map(([url, options]) => [url, options?.params]);

beforeEach(() => {
  api.get.mockReset();
  // The answers do not come: what counts here is which questions are on their way
  api.get.mockReturnValue(new Promise(() => {}));
  // The number on the bell came along with the answer about the session
  keepUnread(0);
});

afterEach(() => localStorage.clear());

describe('the pages of the menu', () => {
  // Reading the code of every page (one brings the chart library) takes a while the first time, and that is not what counts here
  beforeAll(() => Promise.all(Object.values(pages).map(({ load }) => load())), 60000);

  it('are all here, so the mouse on a link can make its page ready', () => {
    expect(Object.keys(pages).sort()).toEqual(navItems.map(({ path }) => path).sort());
  });

  // A page asks for what it shows with the same questions as the mouse on its link did. One that is different would be a
  // request too many, and the page would wait again.
  it.each([...Object.keys(pages), '/transactions?month=2026-10&kind=expense'])('%s: asks at most 2 things, and nothing more once it was made ready', async (path) => {
    await act(async () => getPageReady(path));
    const before = asked();
    expect(before.length).toBeLessThanOrEqual(2);

    const { default: Page } = await pages[path.split('?')[0]].load();
    // A data router, like the one of the app (main.tsx)
    render(<RouterProvider router={createMemoryRouter([{ path: '*', element: <Page /> }], { initialEntries: [path] })} />);
    await act(async () => {});
    expect(asked()).toEqual(before);
  });
});

// The names of the pages and layouts whose code is downloaded while action() runs
async function downloadsOf(action) {
  const spies = Object.entries({ ...pages, ...publicPages }).map(([name, page]) => [name, vi.spyOn(page, 'load')]);
  for (const name of ['/login', '/register']) spies.push(['the story', vi.spyOn(publicPages[name], 'layout')]);
  for (const name of ['app', 'forms']) spies.push([`layout: ${name}`, vi.spyOn(layouts, name)]);
  spies.forEach(([, spy]) => spy.mockResolvedValue({}));
  await action();
  const names = spies.filter(([, spy]) => spy.mock.calls.length > 0).map(([name]) => name);
  spies.forEach(([, spy]) => spy.mockRestore());
  return names;
}

describe('loadFirstPage: the code of the page in the address and of what stands around it', () => {
  const loaded = (path) => downloadsOf(() => loadFirstPage(path));

  it('is the landing page or a form for a visitor', async () => {
    await expect(loaded('/')).resolves.toEqual(['/welcome']);
    await expect(loaded('/login')).resolves.toEqual(['/login', 'the story']);
    // ProtectedRoute sends them from there to the login
    await expect(loaded('/budgets')).resolves.toEqual(['/login', 'the story']);
    await expect(loaded('/no-such-page')).resolves.toEqual([]);
  });

  it('is the page itself, with the sidebar, for somebody who is signed in', async () => {
    localStorage.setItem('token', 'mine');
    await expect(loaded('/')).resolves.toEqual(['/', 'layout: app']);
    await expect(loaded('/settings/profile')).resolves.toEqual(['/settings', 'layout: app']);
    await expect(loaded('/no-such-page')).resolves.toEqual([]);
  });
});

describe('getAppReady: for a visitor who may sign in next', () => {
  afterEach(() => vi.useRealTimers());

  it('wakes the server at once and downloads the login and the Dashboard in a quiet moment', async () => {
    vi.useFakeTimers();
    const names = await downloadsOf(async () => {
      getAppReady();
      expect(asked()).toEqual([['/health', undefined]]);
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(names).toEqual(['/', '/login', 'layout: app', 'layout: forms']);
  });

  it('downloads nothing for a visitor who left before', async () => {
    vi.useFakeTimers();
    const names = await downloadsOf(async () => {
      getAppReady()();
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(names).toEqual([]);
  });
});
