import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSearchText } from './useSearchText.ts';

const change = vi.fn();

// A search box on a page whose search is q
function open(q = '') {
  const view = renderHook((props) => useSearchText(props.q, change), { initialProps: { q } });
  return {
    text: () => view.result.current[0],
    type: (text) => act(() => view.result.current[1](text)),
    address: (next) => view.rerender({ q: next }),
  };
}
const wait = (ms) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  change.mockReset();
});
afterEach(() => vi.useRealTimers());

describe('useSearchText', () => {
  it('searches once per word, not per letter, and adds nothing to the history of the browser', () => {
    const box = open();
    for (const text of ['c', 'co', 'cof ']) {
      box.type(text);
      wait(200);
    }
    expect(change).not.toHaveBeenCalled();
    expect(box.text()).toBe('cof ');
    wait(100);
    expect(change).toHaveBeenCalledTimes(1);
    expect(change).toHaveBeenCalledWith({ q: 'cof' }, { replace: true });
  });

  it('does not search again for the same word with a space', () => {
    const box = open('coffee');
    box.type('coffee ');
    wait(1000);
    expect(change).not.toHaveBeenCalled();
  });

  it('keeps what was typed while the search before was still on its way to the address', () => {
    const box = open();
    box.type('cof');
    wait(300);
    box.type('coffee');
    box.address('cof');
    expect(box.text()).toBe('coffee');
    wait(300);
    expect(change).toHaveBeenLastCalledWith({ q: 'coffee' }, { replace: true });
  });

  it('follows the address when it changes on its own: the Back button, a link, "Clear filters"', () => {
    const box = open('coffee');
    box.address('taxi');
    expect(box.text()).toBe('taxi');
    box.address('');
    expect(box.text()).toBe('');
    wait(1000);
    expect(change).not.toHaveBeenCalled();
  });
});
