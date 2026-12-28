import { afterEach, expect, it, vi } from 'vitest';
import { pressAgain } from './earlyPress.ts';

const pressed = vi.fn();
afterEach(() => {
  document.body.innerHTML = '';
  window.pressedEarly = undefined;
  pressed.mockClear();
});

function show() {
  document.body.innerHTML = '<button data-early="demo"></button><button data-early="language"></button>';
  for (const button of document.querySelectorAll('button')) button.addEventListener('click', () => pressed(button.dataset.early));
}

it('presses the button again that was pressed before its code had arrived, once', () => {
  show();
  window.pressedEarly = 'language';
  pressAgain();
  pressAgain();
  expect(pressed.mock.calls).toEqual([['language']]);
});

it('ends the time in which the page itself listens', () => {
  document.body.innerHTML = '<div id="root" data-waiting></div>';
  pressAgain();
  expect(document.getElementById('root').hasAttribute('data-waiting')).toBe(false);
});

it('presses nothing when nobody has, or when the button is not there any more', () => {
  show();
  pressAgain();
  document.body.innerHTML = '';
  window.pressedEarly = 'demo';
  pressAgain();
  expect(pressed).not.toHaveBeenCalled();
});
