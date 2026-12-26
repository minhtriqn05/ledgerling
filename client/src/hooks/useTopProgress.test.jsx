import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { markChanged } from '../data/changes.ts';
import { useAnswer } from '../data/useAnswer.ts';
import { getActiveRequests, requestFinished, requestStarted } from '../utils/requestTracker.ts';
import { HIDE_AFTER_MS, SHOW_AFTER_MS, useTopProgress } from './useTopProgress.ts';

const wait = (ms) => act(() => vi.advanceTimersByTime(ms));

// The bar above a page that asks for its budgets. The test answers.
let answer;
const load = vi.fn();
function renderPage() {
  return renderHook(() => {
    useAnswer({ key: ['budgets'], load });
    return useTopProgress();
  }).result;
}
const answered = () => act(async () => answer([]));

beforeEach(() => {
  vi.useFakeTimers();
  load.mockReset();
  load.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
});
afterEach(() => {
  while (getActiveRequests() > 0) requestFinished();
  vi.useRealTimers();
});

describe('useTopProgress', () => {
  it('shows while a page waits for its first answer, and goes away a moment after it', async () => {
    const visible = renderPage();
    expect(visible.current).toBe(false);
    wait(SHOW_AFTER_MS);
    expect(visible.current).toBe(true);
    wait(5000);
    expect(visible.current).toBe(true);

    await answered();
    expect(visible.current).toBe(true);
    wait(HIDE_AFTER_MS);
    expect(visible.current).toBe(false);
  });

  it('does not flicker for a quick answer', async () => {
    const visible = renderPage();
    wait(SHOW_AFTER_MS - 1);
    await answered();
    expect(visible.current).toBe(false);
    wait(1000);
    expect(visible.current).toBe(false);
  });

  it('says nothing while numbers that are on screen are asked for again', async () => {
    const visible = renderPage();
    await answered();
    act(() => void markChanged(['budgets']));
    expect(load).toHaveBeenCalledTimes(2);
    wait(1000);
    expect(visible.current).toBe(false);
  });

  it('stays while a change is being saved', () => {
    const { result } = renderHook(() => useTopProgress());
    act(() => requestStarted());
    wait(SHOW_AFTER_MS + 1000);
    expect(result.current).toBe(true);

    act(() => requestFinished());
    expect(result.current).toBe(true);
    wait(HIDE_AFTER_MS);
    expect(result.current).toBe(false);
  });

  it('does not blink between the code of a page and the data it asks for right after', () => {
    const { result } = renderHook(() => useTopProgress());
    act(() => requestStarted());
    wait(SHOW_AFTER_MS);
    act(() => requestFinished()); // the code is there...
    wait(HIDE_AFTER_MS - 50);
    expect(result.current).toBe(true);
    act(() => requestStarted()); // ...and its data is asked for a moment later
    wait(HIDE_AFTER_MS + SHOW_AFTER_MS);
    expect(result.current).toBe(true); // it never went away in between
  });

  it('waits for the last of several requests', () => {
    const { result } = renderHook(() => useTopProgress());
    act(() => {
      requestStarted();
      requestStarted();
    });
    wait(SHOW_AFTER_MS);
    act(() => requestFinished());
    wait(HIDE_AFTER_MS);
    expect(result.current).toBe(true);
    act(() => requestFinished());
    wait(HIDE_AFTER_MS);
    expect(result.current).toBe(false);
  });

  it('never counts below zero', () => {
    requestFinished();
    expect(getActiveRequests()).toBe(0);
  });
});
