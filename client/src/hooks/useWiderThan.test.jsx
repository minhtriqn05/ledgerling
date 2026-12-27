import { act, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useWiderThan } from './useWiderThan.ts';

const seen = [];
function Box() {
  const ref = useRef(null);
  const wider = useWiderThan(ref, 800);
  seen.push(wider);
  return <div ref={ref}>{String(wider)}</div>;
}

let width = 0;
const setWidth = (value) => {
  width = value;
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(() => width);
};

afterEach(() => {
  seen.length = 0;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('useWiderThan', () => {
  it.each([
    [801, 'true'],
    [800, 'false'],
    [390, 'false'],
  ])('at %i pixels says %s', (pixels, text) => {
    setWidth(pixels);
    render(<Box />);
    expect(screen.getByText(text)).toBeInTheDocument();
    // Never a guess first: that would draw one layout and then the other
    expect(seen[0]).toBeNull();
    expect(seen).not.toContain(text !== 'true');
  });

  it('counts as wide without a layout', () => {
    render(<Box />);
    expect(screen.getByText('true')).toBeInTheDocument();
  });

  it('follows the size, until it goes away', () => {
    const observer = { observe: vi.fn(), disconnect: vi.fn() };
    let resized;
    vi.stubGlobal('ResizeObserver', class {
      constructor(run) {
        resized = run;
        Object.assign(this, observer);
      }
    });
    setWidth(1200);
    const { unmount } = render(<Box />);
    expect(screen.getByText('true')).toBeInTheDocument();

    setWidth(600);
    act(() => resized());
    expect(screen.getByText('false')).toBeInTheDocument();
    unmount();
    expect(observer.disconnect).toHaveBeenCalledTimes(1);
  });
});
