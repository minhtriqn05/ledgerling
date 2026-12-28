import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import NotificationsPage from './NotificationsPage.tsx';
import { deleteNotification, getNotifications, getUnreadCount, markAllRead, markRead } from '../api/notifications.ts';
import { renderInApp } from '../test/inApp.jsx';

// The real API client sends HTTP requests; here each test decides what the API answers.
vi.mock('../api/notifications.ts', () => ({
  getNotifications: vi.fn(),
  getUnreadCount: vi.fn(),
  markRead: vi.fn(),
  markAllRead: vi.fn(),
  deleteNotification: vi.fn(),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../context/ToastContext.tsx', () => ({ useToast: () => toast }));
const push = vi.hoisted(() => ({ state: 'off', busy: false, example: 0, turnOn: vi.fn(), turnOff: vi.fn(), closeExample: vi.fn() }));
vi.mock('../hooks/usePush.ts', () => ({ usePush: () => push }));

function makeNotification(id, overrides = {}) {
  return {
    _id: id,
    type: 'budget_warning',
    title: `Title ${id}`,
    message: `Message ${id}`,
    link: '/budgets?month=2026-10',
    params: { categoryName: 'Food', month: '2026-10', percent: 85, spent: 850000, amount: 1000000 },
    read: false,
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    ...overrides,
  };
}
const FOOD = makeNotification('a');
const TRANSPORT = makeNotification('b', { read: true, params: { ...FOOD.params, categoryName: 'Transport', percent: 90 } });

function answer(...items) {
  getNotifications.mockResolvedValue({ items, meta: { page: 1, limit: 10, total: items.length, totalPages: 1 } });
  getUnreadCount.mockResolvedValue(items.filter(({ read }) => !read).length);
}
const renderPage = () => renderInApp(<NotificationsPage />, '/notifications');
const part = (name) => within(screen.getByRole('heading', { name, level: 2 }).closest('section'));

beforeEach(() => {
  vi.resetAllMocks();
  markRead.mockResolvedValue({});
  markAllRead.mockResolvedValue({ updated: 1 });
  deleteNotification.mockResolvedValue({});
});

describe('NotificationsPage', () => {
  it('has the unread ones first, with their text in the language of the user and how long ago they came', async () => {
    answer(FOOD, TRANSPORT);
    renderPage();

    const fresh = await screen.findByRole('button', { name: /^Food has used/ });
    expect(part('New').getByRole('button', { name: /^Food has used/ })).toBe(fresh);
    expect(fresh).toHaveTextContent(/850,000.₫ spent of 1,000,000.₫ for October 2026/);
    expect(fresh).toHaveTextContent('Unread');
    expect(fresh).toHaveTextContent('2h ago');
    expect(part('Earlier').getByRole('button', { name: /^Transport has used/ })).not.toHaveTextContent('Unread');
    expect(screen.getByText('1 unread message.')).toBeInTheDocument();
  });

  it('marks one as read and goes to its link when it is pressed', async () => {
    answer(FOOD, TRANSPORT);
    const { router } = renderPage();
    await userEvent.click(await screen.findByRole('button', { name: /^Food has used/ }));
    expect(markRead).toHaveBeenCalledWith('a');
    expect(router.state.location.pathname + router.state.location.search).toBe('/budgets?month=2026-10');
  });

  it('does not mark one again that is read already', async () => {
    answer(TRANSPORT);
    const { router } = renderPage();
    await userEvent.click(await screen.findByRole('button', { name: /^Transport has used/ }));
    expect(markRead).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe('/budgets');
  });

  it('marks everything as read with one button', async () => {
    answer(FOOD, TRANSPORT);
    renderPage();
    const button = await screen.findByRole('button', { name: 'Mark as read' });
    answer({ ...FOOD, read: true }, TRANSPORT);
    await userEvent.click(button);

    expect(markAllRead).toHaveBeenCalledOnce();
    expect(await screen.findByText('All read.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark as read' })).not.toBeInTheDocument();
    expect(part('Earlier').getAllByRole('listitem')).toHaveLength(2);
  });

  it('keeps them unread when that fails, and says so in a message', async () => {
    answer(FOOD);
    markAllRead.mockRejectedValue({});
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Mark as read' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Cannot reach the server')));
    expect(part('New').getByRole('button', { name: /^Food has used/ })).toBeInTheDocument();
  });

  it('deletes one', async () => {
    answer(FOOD, TRANSPORT);
    renderPage();
    const button = await screen.findByRole('button', { name: 'Delete notification: Transport has used 90% of its budget' });
    answer(FOOD);
    await userEvent.click(button);
    expect(deleteNotification).toHaveBeenCalledWith('b');
    await waitFor(() => expect(screen.queryByText('Budget warning: Transport')).not.toBeInTheDocument());
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Notification deleted'));
  });

  it('shows a friendly text when there are none', async () => {
    answer();
    renderPage();
    expect(await screen.findByRole('heading', { name: "You're all caught up" })).toBeInTheDocument();
  });

  it('shows the error when they cannot be loaded, and tries again', async () => {
    getUnreadCount.mockResolvedValue(0);
    getNotifications.mockRejectedValueOnce({});
    renderPage();
    expect(await screen.findByText(/Cannot reach the server/)).toBeInTheDocument();
    answer(FOOD);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: /^Food has used/ })).toBeInTheDocument();
  });

  it('turns the notifications of the phone on and off, between the new and the earlier ones, and leads to their kinds', async () => {
    answer(FOOD, TRANSPORT);
    const { router, unmount } = renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Turn on notifications' }));
    expect(push.turnOn).toHaveBeenCalledOnce();
    expect(screen.getAllByRole('heading', { level: 2 }).map((title) => title.textContent)).toEqual(['New', 'On your phone', 'Earlier']);
    await userEvent.click(screen.getByRole('button', { name: 'Choose what you get' }));
    expect(router.state.location.pathname).toBe('/settings/notifications');
    unmount();

    push.state = 'on';
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Turn off on this device' }));
    expect(push.turnOff).toHaveBeenCalledOnce();
    push.state = 'off';
  });
});
