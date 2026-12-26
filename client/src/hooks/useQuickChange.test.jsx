import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useQuickChange } from './useQuickChange.js';

const toast = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock('../context/ToastContext.jsx', () => ({ useToast: () => toast }));

const takeBack = vi.fn();
const start = () => renderHook(() => useQuickChange()).result.current;

beforeEach(() => vi.clearAllMocks());

describe('useQuickChange', () => {
  it('shows the change before the request is sent, and says that it was saved', async () => {
    const order = [];
    const show = () => {
      order.push('show');
      return takeBack;
    };
    const quickChange = start();
    let saved;
    await act(async () => {
      saved = await quickChange(show, async () => order.push('request'));
    });
    expect(saved).toBe(true);
    expect(order).toEqual(['show', 'request']);
    expect(takeBack).not.toHaveBeenCalled();
  });

  it('takes it back when the API refuses, and says why', async () => {
    const quickChange = start();
    let saved;
    await act(async () => {
      saved = await quickChange(() => takeBack, () => Promise.reject(new Error('no network')));
    });
    expect(saved).toBe(false);
    expect(takeBack).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith('Cannot reach the server. Please try again.');
  });
});
