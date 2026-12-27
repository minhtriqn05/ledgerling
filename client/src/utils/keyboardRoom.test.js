import { afterEach, describe, expect, it } from 'vitest';
import { watchKeyboard } from './keyboardRoom.ts';

const room = () => document.documentElement.style.getPropertyValue('--keyboard');
afterEach(() => document.documentElement.removeAttribute('style'));

function openPhone() {
  const viewport = Object.assign(new window.EventTarget(), { height: window.innerHeight, offsetTop: 0, scale: 1 });
  watchKeyboard(viewport);
  return (changes) => {
    Object.assign(viewport, changes);
    viewport.dispatchEvent(new Event('resize'));
  };
}

describe('watchKeyboard', () => {
  it('says how high the keyboard is, and forgets it when it is gone', () => {
    const change = openPhone();
    change({ height: window.innerHeight - 300 });
    expect(room()).toBe('300px');
    // The browser has pushed the page up: less of the bottom is covered
    change({ offsetTop: 100 });
    expect(room()).toBe('200px');
    change({ height: window.innerHeight, offsetTop: 0 });
    expect(room()).toBe('');
  });

  it('takes neither the bar of the browser nor a zoomed page for a keyboard', () => {
    const change = openPhone();
    change({ height: window.innerHeight - 60 });
    expect(room()).toBe('');
    change({ height: window.innerHeight / 2, scale: 2 });
    expect(room()).toBe('');
  });

  it('does nothing in a browser that cannot tell', () => {
    expect(() => watchKeyboard(null)).not.toThrow();
  });
});
