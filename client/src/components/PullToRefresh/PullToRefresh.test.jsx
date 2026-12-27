import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { queryClient } from '../../data/queryClient.ts';
import PullToRefresh from './PullToRefresh.tsx';

const realMatchMedia = window.matchMedia;
let refetch;

function openApp({ installed = true } = {}) {
  window.matchMedia = (query) => ({ ...realMatchMedia(query), matches: installed && query.includes('standalone') });
  const { container } = render(<><PullToRefresh /><main>The page</main><dialog open>A form</dialog></>);
  return { coin: container.firstChild };
}

function touch(type, y, { x = 100, target = screen.getByText('The page') } = {}) {
  const event = new Event(type, { bubbles: true });
  event.touches = type === 'touchend' ? [] : [{ clientX: x, clientY: y }];
  return act(async () => void target.dispatchEvent(event));
}
const pulled = (coin) => Number(coin.style.getPropertyValue('--pulled'));

beforeEach(() => {
  refetch = vi.spyOn(queryClient, 'refetchQueries').mockResolvedValue();
});
afterEach(() => {
  window.matchMedia = realMatchMedia;
  vi.restoreAllMocks();
});

describe('PullToRefresh', () => {
  it('asks for everything on the page again when it was pulled far enough, and goes away after that', async () => {
    let answer;
    refetch.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { coin } = openApp();
    await touch('touchstart', 100);
    await touch('touchmove', 160);
    expect(pulled(coin)).toBeGreaterThan(30);
    expect(refetch).not.toHaveBeenCalled();
    await touch('touchmove', 300);
    await touch('touchend');
    expect(refetch).toHaveBeenCalledWith({ type: 'active' });
    expect(screen.getByRole('status')).toHaveTextContent('Refreshing…');

    await act(async () => answer());
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(pulled(coin)).toBe(0);
  });

  it('goes back after a short pull', async () => {
    const { coin } = openApp();
    await touch('touchstart', 100);
    await touch('touchmove', 150);
    await touch('touchend');
    expect(refetch).not.toHaveBeenCalled();
    expect(pulled(coin)).toBe(0);
  });

  it('leaves a finger alone that moves sideways, or starts in a dialog', async () => {
    const { coin } = openApp();
    await touch('touchstart', 100);
    await touch('touchmove', 110, { x: 180 });
    await touch('touchmove', 400, { x: 180 });
    expect(pulled(coin)).toBe(0);

    const dialog = screen.getByText('A form');
    await touch('touchstart', 100, { target: dialog });
    await touch('touchmove', 400, { target: dialog });
    await touch('touchend', 400, { target: dialog });
    expect(refetch).not.toHaveBeenCalled();
  });

  it('leaves it to the browser in a tab', async () => {
    openApp({ installed: false });
    await touch('touchstart', 100);
    await touch('touchmove', 400);
    await touch('touchend');
    expect(refetch).not.toHaveBeenCalled();
  });
});
