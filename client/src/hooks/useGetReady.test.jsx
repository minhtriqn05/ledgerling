import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REST_MS, useGetReady } from './useGetReady.ts';

const getReady = vi.fn();
const Link = () => <a href="/budgets" {...useGetReady(getReady)}>Budgets</a>;
const link = () => screen.getByRole('link');

beforeEach(() => {
  vi.useFakeTimers();
  getReady.mockReset();
});
afterEach(() => vi.useRealTimers());

describe('useGetReady', () => {
  it('waits until the mouse rests on the link', () => {
    render(<Link />);
    fireEvent.pointerEnter(link());
    vi.advanceTimersByTime(REST_MS - 1);
    expect(getReady).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(getReady).toHaveBeenCalledTimes(1);
  });

  it('does nothing for a mouse that only passes over it', () => {
    render(<Link />);
    fireEvent.pointerEnter(link());
    vi.advanceTimersByTime(REST_MS / 2);
    fireEvent.pointerLeave(link());
    vi.advanceTimersByTime(1000);
    expect(getReady).not.toHaveBeenCalled();
  });

  it('runs at once when it is pressed, before the finger or the button is up', () => {
    render(<Link />);
    fireEvent.pointerEnter(link());
    fireEvent.pointerDown(link());
    expect(getReady).toHaveBeenCalledTimes(1);
    // The mouse that rested on it before does not count a second time
    vi.advanceTimersByTime(REST_MS);
    expect(getReady).toHaveBeenCalledTimes(1);
  });

  it('runs for the keyboard when the focus stays on it', () => {
    render(<Link />);
    fireEvent.focus(link());
    fireEvent.blur(link());
    vi.advanceTimersByTime(REST_MS);
    expect(getReady).not.toHaveBeenCalled();
    fireEvent.focus(link());
    vi.advanceTimersByTime(REST_MS);
    expect(getReady).toHaveBeenCalledTimes(1);
  });

  it('forgets it when the link goes away first', () => {
    const { unmount } = render(<Link />);
    fireEvent.pointerEnter(link());
    unmount();
    vi.advanceTimersByTime(REST_MS);
    expect(getReady).not.toHaveBeenCalled();
  });
});
