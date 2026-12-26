import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FAR_ENOUGH, LONG_PRESS_MS, useRowGestures } from './useRowGestures.ts';

const onLeft = vi.fn();
const onRight = vi.fn();
const onLongPress = vi.fn();
const onClick = vi.fn();

function Row({ right = onRight }) {
  const { swiping, handlers } = useRowGestures({ onSwipe: { left: onLeft, right }, onLongPress });
  return (
    <div data-testid="row" data-swiping={swiping ?? undefined} {...handlers} onClick={onClick}>
      Lunch
    </div>
  );
}

const row = () => screen.getByTestId('row');
const touch = { pointerType: 'touch', isPrimary: true, pointerId: 1 };
const down = (more) => fireEvent.pointerDown(row(), { ...touch, clientX: 200, clientY: 100, ...more });
const move = (x, y = 100) => fireEvent.pointerMove(row(), { ...touch, clientX: x, clientY: y });
const up = () => {
  fireEvent.pointerUp(row(), touch);
  fireEvent.click(row());
};

describe('useRowGestures', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it('follows the finger, and a long pull runs the action of that side and no click', () => {
    render(<Row />);
    down();
    move(200 - FAR_ENOUGH);
    expect(row()).toHaveAttribute('data-swiping', 'left');
    expect(row().style.getPropertyValue('--pulled')).toBe(`-${FAR_ENOUGH}px`);
    up();
    expect(onLeft).toHaveBeenCalledOnce();
    expect(onRight).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
    expect(row().style.getPropertyValue('--pulled')).toBe('');
  });

  it('a pull that goes back does nothing', () => {
    render(<Row />);
    down();
    move(290);
    move(205);
    up();
    expect(onRight).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
  });

  it('leaves the finger that scrolls the page alone, and a side without an action', () => {
    render(<Row right={undefined} />);
    down();
    move(190, 140);
    move(60, 150);
    up();
    down();
    move(300);
    up();
    expect(row()).not.toHaveAttribute('data-swiping');
    expect(onLeft).not.toHaveBeenCalled();
  });

  it('holding the row is not a tap', () => {
    render(<Row />);
    down();
    act(() => vi.advanceTimersByTime(LONG_PRESS_MS));
    expect(onLongPress).toHaveBeenCalledOnce();
    up();
    expect(onClick).not.toHaveBeenCalled();
  });

  it('a tap is a click, and a mouse pulls nothing', () => {
    render(<Row />);
    down();
    up();
    expect(onClick).toHaveBeenCalledOnce();
    down({ pointerType: 'mouse' });
    move(20);
    act(() => vi.advanceTimersByTime(LONG_PRESS_MS));
    up();
    expect(onLeft).not.toHaveBeenCalled();
    expect(onLongPress).not.toHaveBeenCalled();
  });
});
