import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useEarlyPress } from './useEarlyPress.ts';

const pressed = vi.fn();
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  window.pressedEarly = undefined;
  pressed.mockClear();
});

function Page() {
  const onPress = useEarlyPress();
  return (
    <div onClickCapture={onPress}>
      <button type="button" data-early="language" onClick={pressed}>
        EN
      </button>
    </div>
  );
}

it('presses again what was pressed before the page worked', () => {
  window.pressedEarly = 'language';
  render(<Page />);
  act(() => vi.runAllTimers());
  expect(pressed).toHaveBeenCalledOnce();
});

// The page still writes presses down in the moment before that. Pressed twice, a list opened and closed again.
it('leaves a press alone that the button has heard itself', () => {
  render(<Page />);
  window.pressedEarly = 'language';
  fireEvent.click(screen.getByRole('button'));
  act(() => vi.runAllTimers());
  expect(pressed).toHaveBeenCalledOnce();
});
