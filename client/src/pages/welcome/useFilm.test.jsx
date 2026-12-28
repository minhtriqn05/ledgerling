import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playFilm } from './film/film.ts';
import { useFilm } from './useFilm.ts';

const { end, idle } = vi.hoisted(() => ({ end: vi.fn(), idle: new Set() }));
vi.mock('./film/film.ts', () => ({ playFilm: vi.fn(() => end) }));
vi.mock('./pictures.ts', () => ({ FILM_PICTURES: {} }));
vi.mock('../../utils/whenIdle.ts', () => ({
  whenIdle: (start) => {
    idle.add(start);
    return () => idle.delete(start);
  },
}));

const page = { current: document.createElement('div') };
const film = () => renderHook(({ isLeaving }) => useFilm(page, true, isLeaving), { initialProps: { isLeaving: false } });
// The page has nothing else to do. Whether something waited for that
function later() {
  const starts = [...idle];
  idle.clear();
  act(() => starts.forEach((start) => start()));
  return starts.length > 0;
}
const plays = () => waitFor(() => expect(playFilm).toHaveBeenCalledTimes(1));

beforeEach(() => {
  vi.clearAllMocks();
  idle.clear();
  // The other tests run with less motion (test/setup.js), and then there is no film
  vi.stubGlobal('matchMedia', (query) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useFilm', () => {
  it('starts when the page has nothing else to do, and plays once it is ready', async () => {
    const { result } = film();
    expect(result.current).toBe('waiting');

    later();
    await plays();
    act(() => playFilm.mock.calls[0][0].onReady());
    expect(result.current).toBe('playing');
  });

  it('waits until the page is loaded, on a phone as well, and for no touch', async () => {
    vi.stubGlobal('matchMedia', (query) => ({ matches: query.includes('coarse'), media: query, addEventListener() {}, removeEventListener() {} }));
    const loading = vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');
    film();
    expect(later()).toBe(false);

    act(() => window.dispatchEvent(new Event('load')));
    expect(later()).toBe(true);
    await plays();
    loading.mockRestore();
  });

  it('stays away while the app is about to open, and comes when that failed', async () => {
    const { rerender } = film();
    rerender({ isLeaving: true });
    expect(later()).toBe(false);

    rerender({ isLeaving: false });
    later();
    await plays();
  });

  it('goes on playing for somebody who is about to leave, so nothing flashes', async () => {
    const { result, rerender } = film();
    later();
    await plays();
    act(() => playFilm.mock.calls[0][0].onReady());

    rerender({ isLeaving: true });
    expect(result.current).toBe('playing');
    expect(end).not.toHaveBeenCalled();
  });
});
