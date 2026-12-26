import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import ScrollArea from './ScrollArea.jsx';
import styles from './ScrollArea.module.css';

// jsdom has no IntersectionObserver: this one only says what the test tells it
let see;
const disconnect = vi.fn();

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', class {
    constructor(report) {
      see = (...seen) => act(() => report(seen.map((isIntersecting) => ({ isIntersecting }))));
    }

    observe() {}

    disconnect = disconnect;
  });
});
afterEach(() => vi.unstubAllGlobals());

const area = () => screen.getByText('A long list').parentElement;

describe('ScrollArea', () => {
  it('fades its last line out only while there is more below', () => {
    render(
      <ScrollArea>
        <p>A long list</p>
      </ScrollArea>
    );
    expect(area()).not.toHaveClass(styles.more);
    see(false);
    expect(area()).toHaveClass(styles.more);
    // Two reports at once: the last one counts
    see(false, true);
    expect(area()).not.toHaveClass(styles.more);
  });

  it('stops watching when it goes away', () => {
    const { unmount } = render(
      <ScrollArea>
        <p>A long list</p>
      </ScrollArea>
    );
    unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});
