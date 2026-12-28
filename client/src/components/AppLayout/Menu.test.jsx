import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Menu from './Menu.tsx';
import { getUnreadCount } from '../../api/notifications.ts';
import { queryClient } from '../../data/queryClient.ts';
import { markChanged } from '../../data/changes.ts';
import { renderInApp } from '../../test/inApp.jsx';

vi.mock('../../api/notifications.ts', () => ({ getUnreadCount: vi.fn() }));

const handlers = { onSearch: vi.fn(), onQuickAdd: vi.fn(), onMore: vi.fn() };
const renderMenu = (at) => renderInApp(<Menu user={{ name: 'Tri' }} {...handlers} />, at);

beforeEach(() => {
  vi.resetAllMocks();
  getUnreadCount.mockResolvedValue(0);
});

describe('Menu', () => {
  it('leads to the pages, and marks the one that is open', () => {
    renderMenu('/budgets');
    const pages = within(screen.getByRole('navigation', { name: 'Main navigation' }));
    expect(pages.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/');
    expect(pages.getByRole('link', { current: 'page' })).toHaveTextContent('Budgets');
    expect(screen.getByRole('link', { name: 'Ledgerling, go to the Dashboard' })).toHaveAttribute('href', '/');
  });

  it('opens the search, the entry sheet and More', async () => {
    renderMenu();
    await userEvent.click(screen.getByRole('button', { name: 'Search…' }));
    expect(handlers.onSearch).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Other pages and settings' }));
    expect(handlers.onMore).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'New entry' }));
    expect(handlers.onQuickAdd).toHaveBeenCalledOnce();
  });
});

describe('the bell', () => {
  it('has the number of unread notifications on it and in its name, and leads to their page', async () => {
    getUnreadCount.mockResolvedValue(3);
    renderMenu();
    const bell = await screen.findByRole('link', { name: 'Notifications, 3 unread' });
    expect(bell).toHaveTextContent('3');
    expect(bell).toHaveAttribute('href', '/notifications');
  });

  it('has no number when nothing is unread, and 99+ for very many', async () => {
    const { unmount } = renderMenu();
    expect(await screen.findByRole('link', { name: 'Notifications' })).not.toHaveTextContent(/\d/);
    unmount();
    getUnreadCount.mockResolvedValue(250);
    queryClient.clear();
    renderMenu();
    expect(await screen.findByRole('link', { name: 'Notifications, 250 unread' })).toHaveTextContent('99+');
  });

  it('asks for the number again when data was changed somewhere in the app', async () => {
    getUnreadCount.mockResolvedValueOnce(0).mockResolvedValue(1);
    renderMenu();
    await vi.waitFor(() => expect(getUnreadCount).toHaveBeenCalledOnce());

    // Without the live connection nobody says that a budget is used up now
    act(() => void markChanged(['transactions']));
    expect(await screen.findByRole('link', { name: 'Notifications, 1 unread' })).toBeInTheDocument();
  });
});
