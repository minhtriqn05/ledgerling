import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DATA_CHANGED_EVENT } from '../api/client.js';
import { useLiveStatus, useSocketEvent } from '../context/SocketContext.jsx';
import { isLive } from './queryClient.js';
import { useAnswer } from './useAnswer.js';
import { QUIET_MS, TRY_AGAIN_MS, useLiveAnswers } from './useLiveAnswers.js';

// The stand-in keeps the handlers, so a test can play the socket
const handlers = {};
vi.mock('../context/SocketContext.jsx', () => ({ useSocketEvent: vi.fn(), useLiveStatus: vi.fn() }));

const goals = vi.fn();
const templates = vi.fn();

// An app with the goals and the templates on screen
async function openApp() {
  const view = renderHook(() => {
    useLiveAnswers();
    useAnswer({ key: ['goals'], load: goals });
    useAnswer({ key: ['templates'], load: templates });
  });
  await wait(0);
  goals.mockClear();
  templates.mockClear();
  return view;
}

const wait = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));
const socketSays = (event, payload) => act(() => handlers[event](payload));

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-24T05:00:00.000Z') });
  goals.mockResolvedValue([]);
  templates.mockResolvedValue([]);
  useLiveStatus.mockReturnValue('live');
  useSocketEvent.mockImplementation((event, handler) => {
    handlers[event] = handler;
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useLiveAnswers', () => {
  it('asks again for what another device changed, after a short quiet moment, and for nothing else', async () => {
    await openApp();
    socketSays('data:changed', { resource: 'goals' });
    expect(goals).not.toHaveBeenCalled();
    await wait(QUIET_MS);
    expect(goals).toHaveBeenCalledTimes(1);
    expect(templates).not.toHaveBeenCalled();
  });

  it('gives one round of questions for a burst of changes', async () => {
    await openApp();
    for (let i = 0; i < 5; i += 1) {
      socketSays('data:changed', { resource: i % 2 ? 'goals' : 'templates' });
      await wait(QUIET_MS / 2);
    }
    await wait(QUIET_MS);
    expect(goals).toHaveBeenCalledTimes(1);
    expect(templates).toHaveBeenCalledTimes(1);
  });

  it('waits in a tab in the background, and asks once when somebody looks at it again', async () => {
    const tab = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const comeBack = () => act(async () => document.dispatchEvent(new Event('visibilitychange')));
    await openApp();
    for (const resource of ['goals', 'templates', 'goals']) {
      socketSays('data:changed', { resource });
      await wait(QUIET_MS);
    }
    expect(goals).not.toHaveBeenCalled();

    tab.mockReturnValue('visible');
    await comeBack();
    await comeBack();
    expect(goals).toHaveBeenCalledTimes(1);
    expect(templates).toHaveBeenCalledTimes(1);
  });

  it('asks for everything after a reconnect: events may have been missed', async () => {
    await openApp();
    await act(async () => handlers.reconnected());
    expect(goals).toHaveBeenCalledTimes(1);
    expect(templates).toHaveBeenCalledTimes(1);
  });

  it('asks at once for what this device changed: the answer to the write says it', async () => {
    await openApp();
    await act(async () => window.dispatchEvent(new CustomEvent(DATA_CHANGED_EVENT, { detail: { resources: ['goals', 'transactions'] } })));
    expect(goals).toHaveBeenCalledTimes(1);
    expect(templates).not.toHaveBeenCalled();
  });

  it('asks for nothing any more after the log out', async () => {
    const { unmount } = await openApp();
    socketSays('data:changed', { resource: 'goals' });
    unmount();
    await wait(QUIET_MS);
    window.dispatchEvent(new CustomEvent(DATA_CHANGED_EVENT, { detail: { resources: ['goals'] } }));
    await wait(QUIET_MS);
    expect(goals).not.toHaveBeenCalled();
  });

  it('knows whether the live connection is up', async () => {
    const { rerender, unmount } = await openApp();
    expect(isLive()).toBe(true);
    useLiveStatus.mockReturnValue('reconnecting');
    rerender();
    expect(isLive()).toBe(false);
    useLiveStatus.mockReturnValue('live');
    rerender();
    unmount();
    expect(isLive()).toBe(false);
  });

  it('asks again every few seconds for numbers that did not come, while the tab is open', async () => {
    const tab = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    await openApp();
    goals.mockRejectedValue(new Error('no network'));
    await act(async () => handlers.reconnected());
    expect(goals).toHaveBeenCalledTimes(1);
    await wait(TRY_AGAIN_MS);
    expect(goals).toHaveBeenCalledTimes(2);
    tab.mockReturnValue('hidden');
    await wait(TRY_AGAIN_MS);
    expect(goals).toHaveBeenCalledTimes(2);

    tab.mockReturnValue('visible');
    goals.mockResolvedValue([]);
    await wait(TRY_AGAIN_MS);
    expect(goals).toHaveBeenCalledTimes(3);
    await wait(TRY_AGAIN_MS * 3);
    expect(goals).toHaveBeenCalledTimes(3);
    // What came at the first try is not asked for again
    expect(templates).toHaveBeenCalledTimes(1);
  });

  it('asks for everything when the tab comes back on another day in Vietnam, not on the same day', async () => {
    const tab = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    const comeBack = () => act(async () => document.dispatchEvent(new Event('visibilitychange')));
    await openApp();
    await comeBack();
    expect(goals).not.toHaveBeenCalled();

    // 17:00 UTC is midnight in Vietnam
    vi.setSystemTime(new Date('2026-12-24T17:01:00.000Z'));
    tab.mockReturnValue('hidden');
    await comeBack();
    expect(goals).not.toHaveBeenCalled();
    tab.mockReturnValue('visible');
    await comeBack();
    expect(goals).toHaveBeenCalledTimes(1);
    await comeBack();
    expect(goals).toHaveBeenCalledTimes(1);
  });
});
