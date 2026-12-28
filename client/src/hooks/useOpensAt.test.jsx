import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useOpensAt } from './useOpensAt.ts';

let part;
let place;
let grow; // what the page does when something above the part has arrived

beforeEach(() => {
  part = document.createElement('section');
  part.id = 'data';
  // Its place in the page at rest, whatever moves at the moment
  Object.defineProperty(part, 'offsetTop', { get: () => place });
  place = 900;
  part.style.scrollMarginTop = '80px';
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  document.body.append(part);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback) {
        grow = callback;
      }
      observe() {}
      disconnect() {
        grow = () => {};
      }
    }
  );
});
afterEach(() => {
  part.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('useOpensAt', () => {
  it('stays at the part while the page above it grows, until somebody moves the page', () => {
    renderHook(() => useOpensAt('data'));
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 820, behavior: 'instant' });
    place = 1000;
    act(() => grow());
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 920, behavior: 'instant' });

    window.dispatchEvent(new Event('wheel'));
    act(() => grow());
    expect(window.scrollTo).toHaveBeenCalledTimes(2);
  });

  it('leaves the page alone without a part', () => {
    renderHook(() => useOpensAt(undefined));
    expect(window.scrollTo).not.toHaveBeenCalled();
  });
});
