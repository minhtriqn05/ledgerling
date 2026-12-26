import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import OneDay from './OneDay.tsx';
import { MOMENT_MS } from './useDayStory.ts';

// The setup of the tests asks for less motion; this story has to play
vi.mock('motion/react', () => ({ useReducedMotion: () => false }));

let show;
const chosen = () => screen.getByRole('tab', { selected: true }).textContent;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback) {
      show = (isIntersecting) => act(() => callback([{ isIntersecting }]));
    }
    observe() {}
    disconnect() {}
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const wait = (ms) => act(() => vi.advanceTimersByTime(ms));

describe('OneDay', () => {
  it('waits until it is in the window, plays once to the last moment and stays there', () => {
    render(<OneDay />);
    wait(MOMENT_MS * 3);
    expect(chosen()).toContain('07:00');

    show(true);
    wait(MOMENT_MS);
    expect(chosen()).toContain('12:00');
    for (let i = 0; i < 9; i += 1) wait(MOMENT_MS);
    expect(chosen()).toContain('23:00');
  });

  it('waits while the mouse is over it', () => {
    const { container } = render(<OneDay />);
    show(true);
    fireEvent.mouseEnter(container.querySelector('#welcome-moment').parentElement);
    wait(MOMENT_MS * 2);
    expect(chosen()).toContain('07:00');
  });

  it('stops for good when somebody chooses a moment, and shows what belongs to it', () => {
    render(<OneDay />);
    show(true);
    fireEvent.click(screen.getByRole('tab', { name: /20:00/ }));
    wait(MOMENT_MS * 2);
    expect(chosen()).toContain('20:00');
    expect(screen.getByRole('tabpanel', { name: /Milk tea/ })).toHaveTextContent('Nam paid back');
  });

  it('is moved with the arrow keys, from the last moment to the first', () => {
    render(<OneDay />);
    fireEvent.keyDown(screen.getByRole('tab', { selected: true }), { key: 'ArrowLeft' });
    expect(chosen()).toContain('23:00');
    expect(screen.getByRole('tab', { selected: true })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('tab', { selected: true }), { key: 'ArrowRight' });
    expect(chosen()).toContain('07:00');
  });
});
