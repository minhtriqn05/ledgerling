import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import LoadingState, { SLOW_AFTER_MS } from './LoadingState.tsx';

afterEach(() => {
  vi.useRealTimers();
});

describe('LoadingState', () => {
  it('says "Loading…" by default', () => {
    render(<LoadingState />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
  });

  it('says the slow text after a few seconds, so a long wait does not look stuck', () => {
    vi.useFakeTimers();
    render(<LoadingState fullScreen slowText="Starting the server…" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
    act(() => vi.advanceTimersByTime(SLOW_AFTER_MS - 1));
    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole('status')).toHaveTextContent('Starting the server…');
  });

  it('draws as many rows or cards as come, as large as they are', () => {
    const { container, rerender } = render(<LoadingState skeleton="rows" head count={4} height="74px">Loading rules…</LoadingState>);
    expect(screen.getByRole('status')).toHaveTextContent('Loading rules…');
    expect(container.querySelectorAll('[class*="row"]:not([class*="rows"])')).toHaveLength(4);
    expect(container.querySelector('[class*="rows"]')).toHaveStyle({ '--row-height': '74px' });
    expect(container.querySelector('[class*="head"]')).toBeInTheDocument();

    rerender(<LoadingState skeleton="cards" count={9} minWidth="200px" height="122px" />);
    expect(container.querySelectorAll('[class*="card"]:not([class*="cards"])')).toHaveLength(9);
    expect(container.querySelector('[class*="cards"]')).toHaveStyle({ '--card-width': '200px', '--card-height': '122px' });
  });

  it('keeps its text without slowText', () => {
    vi.useFakeTimers();
    render(<LoadingState>Loading the report…</LoadingState>);
    act(() => vi.advanceTimersByTime(SLOW_AFTER_MS * 2));
    expect(screen.getByRole('status')).toHaveTextContent('Loading the report…');
  });
});
