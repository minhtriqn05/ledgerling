import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MoreSheet from './MoreSheet.tsx';
import { updatePreferences } from '../../api/users.ts';
import { ThemeProvider } from '../../context/ThemeContext.tsx';
import { waitingEntries } from '../../outbox/outbox.ts';
import { renderInApp } from '../../test/inApp.jsx';

const auth = vi.hoisted(() => ({ user: null, logout: vi.fn(), updateUser: vi.fn() }));
vi.mock('../../context/AuthContext.tsx', () => ({ useAuth: () => auth }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => ({ error: vi.fn() }) }));
vi.mock('../../api/users.ts', () => ({ updatePreferences: vi.fn() }));
vi.mock('../../api/notifications.ts', () => ({ getUnreadCount: async () => 2 }));
vi.mock('../../outbox/outbox.ts', async (original) => ({ ...(await original()), waitingEntries: vi.fn() }));

const handlers = { onPicture: vi.fn(), onClose: vi.fn(), onLogout: vi.fn() };
const TRI = { name: 'Tri', role: 'user' };

function renderSheet(user = TRI) {
  auth.user = user;
  return renderInApp(
    <ThemeProvider>
      <MoreSheet user={user} {...handlers} />
    </ThemeProvider>
  );
}
const choice = (name) => within(screen.getByRole('group', { name }));

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  vi.resetAllMocks();
  updatePreferences.mockResolvedValue(TRI);
  waitingEntries.mockReturnValue([]);
});

describe('MoreSheet', () => {
  it('shows who is signed in, and the pages that no bar has', async () => {
    const { router } = renderSheet();
    expect(screen.getByTestId('account-name')).toHaveTextContent('Tri');
    const pages = within(screen.getByRole('navigation', { name: 'Other pages' }));
    expect(pages.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
    expect(await pages.findByText('2')).toBeInTheDocument(); // unread notifications
    await userEvent.click(pages.getByRole('link', { name: 'Settings' }));
    expect(router.state.location.pathname).toBe('/settings');
    expect(handlers.onClose).toHaveBeenCalledOnce();
  });

  it('has the Admin page for an admin only', () => {
    renderSheet({ ...TRI, role: 'admin' });
    expect(screen.getByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin');
  });

  it('opens the pictures, which the shared demo account cannot change', async () => {
    const { unmount } = renderSheet();
    await userEvent.click(screen.getByRole('button', { name: 'Change the picture' }));
    expect(handlers.onPicture).toHaveBeenCalledOnce();
    unmount();
    renderSheet({ ...TRI, isDemo: true });
    expect(screen.queryByRole('button', { name: 'Change the picture' })).not.toBeInTheDocument();
  });

  it('starts with what the device says, and changes the theme at once and on the account', async () => {
    renderSheet();
    expect(choice('Appearance').getByRole('button', { pressed: true })).toHaveTextContent('System');
    await userEvent.click(choice('Appearance').getByRole('button', { name: 'Dark' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(updatePreferences).toHaveBeenCalledWith({ theme: 'dark' });
    expect(choice('Appearance').getByRole('button', { pressed: true })).toHaveTextContent('Dark');
    expect(handlers.onClose).not.toHaveBeenCalled();
  });

  it('leaves the dark theme for whoever picks a light over the valley, which is always the night there', async () => {
    localStorage.setItem('ledgerling.theme', 'dark');
    renderSheet();
    await userEvent.click(choice('Landscape by day').getByRole('button', { name: 'Evening' }));
    expect(choice('Landscape by day').getByRole('button', { pressed: true })).toHaveTextContent('Evening');
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(updatePreferences).toHaveBeenCalledWith({ daylight: 'dusk' });
  });

  it('logs out at once, and asks first when something has not been sent yet', async () => {
    const { router, unmount } = renderSheet();
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(auth.logout).toHaveBeenCalledOnce();
    expect(router.state.location.pathname).toBe('/login');
    unmount();

    waitingEntries.mockReturnValue([{ state: 'waiting', late: true }]);
    renderSheet();
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(auth.logout).toHaveBeenCalledOnce();
    expect(handlers.onLogout).toHaveBeenCalledOnce();
    // The dialog that asks calls this when it is decided
    handlers.onLogout.mock.calls[0][0]();
    expect(auth.logout).toHaveBeenCalledTimes(2);
  });
});
