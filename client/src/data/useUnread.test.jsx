import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getUnreadCount } from '../api/notifications.js';
import { useLiveStatus, useSocketEvent } from '../context/SocketContext.jsx';
import { keepUnread } from './notifications.js';
import { QUIET_MS, useLiveAnswers } from './useLiveAnswers.js';
import { ASK_EVERY_MS, useUnread } from './useUnread.js';

vi.mock('../api/notifications.js', () => ({ getUnreadCount: vi.fn() }));
vi.mock('../context/SocketContext.jsx', () => ({ useSocketEvent: vi.fn(), useLiveStatus: vi.fn() }));

const handlers = {};

function Bell() {
  useLiveAnswers();
  return <span data-testid="unread">{useUnread()}</span>;
}

const unread = () => screen.getByTestId('unread');
const wait = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));

// The number came along with the answer about the session
async function renderBell(live = 'live') {
  useLiveStatus.mockReturnValue(live);
  keepUnread(2);
  render(<Bell />);
  await wait(0);
}

beforeEach(() => {
  vi.useFakeTimers();
  getUnreadCount.mockReset();
  getUnreadCount.mockResolvedValue(5);
  useSocketEvent.mockImplementation((event, handler) => {
    handlers[event] = handler;
  });
});

afterEach(() => vi.useRealTimers());

describe('the number on the bell', () => {
  it('is there without a request, because the session brought it', async () => {
    await renderBell();
    expect(unread()).toHaveTextContent('2');
    expect(getUnreadCount).not.toHaveBeenCalled();
  });

  it('is asked for when an older API did not send it', async () => {
    useLiveStatus.mockReturnValue('live');
    render(<Bell />);
    expect(unread()).toHaveTextContent('0');
    await wait(0);
    expect(unread()).toHaveTextContent('5');
  });

  it('goes up at once on notification:new, without asking the API', async () => {
    await renderBell();
    await act(async () => handlers['notification:new']({ id: '1', type: 'budget_over' }));
    expect(unread()).toHaveTextContent('3');
    expect(getUnreadCount).not.toHaveBeenCalled();
  });

  it('asks for the true number when the notifications changed on another device', async () => {
    await renderBell();
    getUnreadCount.mockResolvedValue(0);
    act(() => handlers['data:changed']({ resource: 'notifications' }));
    await wait(QUIET_MS);
    expect(unread()).toHaveTextContent('0');
  });

  it('ignores a change of something else', async () => {
    await renderBell();
    act(() => handlers['data:changed']({ resource: 'goals' }));
    await wait(QUIET_MS);
    expect(getUnreadCount).not.toHaveBeenCalled();
  });

  it('asks again after a reconnect', async () => {
    await renderBell();
    await act(async () => handlers.reconnected());
    expect(getUnreadCount).toHaveBeenCalledTimes(1);
    expect(unread()).toHaveTextContent('5');
  });

  it('is asked for every minute while there is no live connection, and not at all while there is', async () => {
    await renderBell('reconnecting');
    await wait(ASK_EVERY_MS);
    expect(getUnreadCount).toHaveBeenCalledTimes(1);
    await wait(ASK_EVERY_MS);
    expect(getUnreadCount).toHaveBeenCalledTimes(2);
  });

  it('is left alone while the live connection is up', async () => {
    await renderBell();
    await wait(5 * ASK_EVERY_MS);
    expect(getUnreadCount).not.toHaveBeenCalled();
  });
});
