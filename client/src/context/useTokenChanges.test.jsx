import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keepAnswersOf } from '../data/storage.js';
import { SESSION_EXPIRED_EVENT } from '../utils/sessionEvents.js';
import { useTokenChanges } from './useTokenChanges.js';

vi.mock('idb', () => import('../test/memoryDb.js'));

const onToken = vi.fn();
const onRefused = vi.fn();
const onLogout = vi.fn();
const listen = () => renderHook(() => useTokenChanges({ onToken, onRefused, onLogout }));

// What the browser says in this tab after another one has changed the token
const hear = (key = 'token') => window.dispatchEvent(new StorageEvent('storage', { key }));

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});
afterEach(() => localStorage.clear());

describe('useTokenChanges', () => {
  it('hears of a request of this tab that was refused', () => {
    listen();
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    expect(onRefused).toHaveBeenCalledTimes(1);
  });

  it('hears of a sign-in in another tab, and of whom', () => {
    listen();
    keepAnswersOf('bob');
    localStorage.setItem('token', 'token-b');
    hear();
    expect(onToken.mock.calls).toEqual([['token-b', 'bob']]);
  });

  it('knows a log out in another tab from a session that expired there', () => {
    listen();
    localStorage.setItem('ledgerling.cacheOwner', 'ann');
    hear();
    expect(onRefused).toHaveBeenCalledTimes(1);
    expect(onLogout).not.toHaveBeenCalled();

    localStorage.removeItem('ledgerling.cacheOwner');
    hear();
    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(onRefused).toHaveBeenCalledTimes(1);
  });

  it('goes by what is there now: a tab that slept hears late of a log out before the last sign-in', () => {
    listen();
    keepAnswersOf('ann');
    localStorage.setItem('token', 'token-2');
    window.dispatchEvent(new StorageEvent('storage', { key: 'token', newValue: null }));
    expect(onLogout).not.toHaveBeenCalled();
    expect(onToken).toHaveBeenCalledWith('token-2', 'ann');
  });

  it('leaves everything else alone, and stops when it is no longer needed', () => {
    const { unmount } = listen();
    hear('ledgerling.theme');
    unmount();
    hear();
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    [onToken, onRefused, onLogout].forEach((handler) => expect(handler).not.toHaveBeenCalled());
  });
});
