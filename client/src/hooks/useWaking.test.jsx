import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useWaking } from './useWaking.ts';

const wait = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('useWaking', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it('says nothing about an answer that comes within three seconds', async () => {
    const { result, rerender } = renderHook(({ waiting }) => useWaking(waiting), { initialProps: { waiting: true } });
    await wait(2900);
    expect(result.current.asleep).toBe(false);
    rerender({ waiting: false });
    expect(localStorage.getItem('ledgerling.wakeSeconds')).toBeNull();
  });

  it('goes on with the seconds that pass, and never says it is done before it is', async () => {
    const { result } = renderHook(() => useWaking(true));
    await wait(9000);
    expect(result.current).toMatchObject({ asleep: true, expected: 50 });
    expect(result.current.progress).toBeCloseTo(9 / 45, 2);
    await wait(120_000);
    expect(result.current.progress).toBe(0.95);
  });

  it('measures against the last time on this device', async () => {
    const { result, rerender } = renderHook(({ waiting }) => useWaking(waiting), { initialProps: { waiting: true } });
    await wait(20_000);
    rerender({ waiting: false });
    expect(result.current.asleep).toBe(false);

    rerender({ waiting: true });
    await wait(10_000);
    expect(result.current.expected).toBe(20);
    expect(result.current.progress).toBeCloseTo(0.5, 1);
  });
});
