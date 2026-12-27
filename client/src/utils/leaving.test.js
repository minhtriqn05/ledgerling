import { afterEach, describe, expect, it, vi } from 'vitest';
import { holdPage, whenFree } from './leaving.ts';

// Closes the tab: does the browser ask first?
function asksFirst() {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

let releases = [];
const hold = () => {
  const release = holdPage();
  releases.push(release);
  return release;
};

afterEach(() => {
  releases = [];
});

describe('what would be lost if the page went away', () => {
  it('makes the browser ask, until the last of it is safe', () => {
    expect(asksFirst()).toBe(false);
    const first = hold();
    const second = hold();
    expect(asksFirst()).toBe(true);
    first();
    expect(asksFirst()).toBe(true);
    second();
    expect(asksFirst()).toBe(false);
  });

  it('makes a reload of the app itself wait, once', () => {
    const reload = vi.fn();
    const first = hold();
    const second = hold();
    whenFree(reload);
    first();
    expect(reload).not.toHaveBeenCalled();
    second();
    expect(reload).toHaveBeenCalledTimes(1);

    hold()();
    expect(reload).toHaveBeenCalledTimes(1);
    whenFree(reload);
    expect(reload).toHaveBeenCalledTimes(2);
  });
});
