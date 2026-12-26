import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { markChanged } from './changes.ts';
import { patch } from './patch.ts';
import { queryClient, setLive } from './queryClient.ts';
import { preload, useAnswer, useChoices, useShown } from './useAnswer.ts';

// The budgets stand for any answer. load: what the API does.
const budgets = (load, more) => ({ key: ['budgets', '2026-12'], load, ...more });
const show = (question, options) => renderHook(() => useAnswer(question, options));

// A request the test answers by itself
function slow() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, answer: (data) => act(async () => resolve(data)), refuse: (error) => act(async () => reject(error)) };
}

// The API says that the budgets are other ones now
const changed = () => act(() => void markChanged(['budgets']));

afterEach(() => vi.useRealTimers());

describe('useAnswer', () => {
  it('has nothing to show at first, then the answer', async () => {
    const first = slow();
    const { result } = show(budgets(() => first.promise));
    expect(result.current).toMatchObject({ data: null, loading: true, error: '', changing: false });

    await first.answer(['a']);
    expect(result.current).toMatchObject({ data: ['a'], loading: false, error: '' });
  });

  it('shows a kept answer at once when the page opens again, without asking for it', async () => {
    const load = vi.fn().mockResolvedValue(['a']);
    const { result, unmount } = show(budgets(load));
    await waitFor(() => expect(result.current.data).toEqual(['a']));
    unmount();

    const again = show(budgets(load));
    expect(again.result.current).toMatchObject({ data: ['a'], loading: false });
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('asks again on that page when the answer may be out of date, and shows the kept one meanwhile', async () => {
    const load = vi.fn().mockResolvedValue(['a']);
    const { result, unmount } = show(budgets(load));
    await waitFor(() => expect(result.current.data).toEqual(['a']));
    unmount();
    changed();
    expect(load).toHaveBeenCalledTimes(1);

    const second = slow();
    load.mockReturnValue(second.promise);
    const again = show(budgets(load));
    expect(again.result.current).toMatchObject({ data: ['a'], loading: false });
    await second.answer(['a', 'b']);
    expect(again.result.current.data).toEqual(['a', 'b']);
  });

  it('counts an answer as good for much longer while the live connection is up', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const load = vi.fn().mockResolvedValue(['a']);
    const open = async () => {
      const view = show(budgets(load));
      await act(async () => {});
      view.unmount();
    };
    await open();

    setLive(true);
    vi.setSystemTime(Date.now() + 5 * 60 * 1000);
    await open();
    expect(load).toHaveBeenCalledTimes(1);

    // Without it, nobody says what other devices do
    setLive(false);
    await open();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('replaces the numbers on screen without a loading state when they changed', async () => {
    const load = vi.fn().mockResolvedValueOnce(['old']);
    const { result } = show(budgets(load));
    await waitFor(() => expect(result.current.data).toEqual(['old']));

    const second = slow();
    load.mockReturnValue(second.promise);
    changed();
    expect(result.current).toMatchObject({ data: ['old'], loading: false });
    await second.answer(['new']);
    expect(result.current.data).toEqual(['new']);
  });

  it('keeps the numbers on screen when the newer ones do not come', async () => {
    const load = vi.fn().mockResolvedValueOnce(['old']).mockRejectedValueOnce(new Error('no network'));
    const { result } = show(budgets(load));
    await waitFor(() => expect(result.current.data).toEqual(['old']));

    await act(() => markChanged(['budgets']));
    expect(load).toHaveBeenCalledTimes(2);
    expect(result.current).toMatchObject({ data: ['old'], error: '' });
  });

  it('counts an answer that nobody announces changes of as good for its own time (goodFor), also while live', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    setLive(true);
    const load = vi.fn().mockResolvedValue(['a']);
    const open = async (minutes) => {
      vi.setSystemTime(Date.now() + minutes * 60 * 1000);
      const view = show(budgets(load, { goodFor: 60 * 1000 }));
      await act(async () => {});
      expect(view.result.current.data).toEqual(['a']);
      view.unmount();
    };
    await open(0);
    await open(0.5);
    expect(load).toHaveBeenCalledTimes(1);
    await open(1);
    expect(load).toHaveBeenCalledTimes(2);
    setLive(false);
  });

  it('says why there is nothing to show, and reload() is loading again', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('no network'));
    const { result } = show(budgets(load));
    await waitFor(() => expect(result.current.error).toBe('Cannot reach the server. Please try again.'));
    expect(result.current).toMatchObject({ data: null, loading: false });

    const second = slow();
    load.mockReturnValue(second.promise);
    await act(async () => void result.current.reload());
    expect(result.current).toMatchObject({ data: null, loading: true, error: '' });
    await second.answer(['a']);
    expect(result.current).toMatchObject({ data: ['a'], loading: false, error: '' });
  });

  it('asks a second time when something changed while the first answer was on its way', async () => {
    const first = slow();
    const load = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValueOnce(['a', 'b']);
    const { result } = show(budgets(load));

    changed();
    expect(result.current).toMatchObject({ data: null, loading: true });
    // This answer may have been worked out before the change
    await first.answer(['a']);
    await waitFor(() => expect(result.current.data).toEqual(['a', 'b']));
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('says why when that first answer does not come at all', async () => {
    const first = slow();
    const load = vi.fn(() => first.promise);
    const { result } = show(budgets(load));
    changed();
    await first.refuse(new Error('no network'));
    expect(result.current).toMatchObject({ data: null, loading: false, error: 'Cannot reach the server. Please try again.' });
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('does not use an answer that was asked for before a change on screen, and asks once more', async () => {
    const late = slow();
    const load = vi.fn().mockResolvedValueOnce(['a']).mockReturnValueOnce(late.promise).mockResolvedValueOnce(['a', 'b', 'c']);
    const { result } = show(budgets(load));
    await waitFor(() => expect(result.current.data).toEqual(['a']));

    changed();
    await act(async () => void patch(['budgets'], (list) => [...list, 'b']));
    expect(result.current.data).toEqual(['a', 'b']);
    // The late answer does not know "b" yet
    await late.answer(['a']);
    expect(result.current.data).toEqual(['a', 'b']);
    changed();
    await waitFor(() => expect(result.current.data).toEqual(['a', 'b', 'c']));
  });

  it('waits with the question while enabled is false', async () => {
    const load = vi.fn().mockResolvedValue(['a']);
    const { result, rerender } = renderHook(({ enabled }) => useAnswer(budgets(load), { enabled }), { initialProps: { enabled: false } });
    expect(result.current).toMatchObject({ data: null, loading: false });
    expect(load).not.toHaveBeenCalled();

    rerender({ enabled: true });
    await waitFor(() => expect(result.current.data).toEqual(['a']));
  });

  it('asks again and again with askEvery', async () => {
    vi.useFakeTimers();
    const load = vi.fn().mockResolvedValue(['a']);
    show(budgets(load), { askEvery: 1000 });
    await act(() => vi.advanceTimersByTimeAsync(2500));
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('does not ask for something that is there already when askOnOpen is false', async () => {
    const load = vi.fn().mockResolvedValue(5);
    const question = budgets(load, { askOnOpen: false });
    queryClient.setQueryData(question.key, 3);
    changed();
    expect(show(question).result.current.data).toBe(3);
    expect(load).not.toHaveBeenCalled();
  });
});

describe('useAnswer with keepPrevious: another question in the same place', () => {
  const ofMonth = (month, load) => ({ key: ['budgets', month], load });

  // What a page shows: the numbers, and the month they belong to
  function open(load) {
    return renderHook(
      ({ month }) => {
        const { data, changing, loading, error } = useAnswer(ofMonth(month, () => load(month)), { keepPrevious: true });
        return { data, changing, loading, error, shown: useShown(month, changing) };
      },
      { initialProps: { month: '2026-11' } }
    );
  }

  it('leaves the numbers of the month before on screen until the new ones are there', async () => {
    const december = slow();
    const load = vi.fn((month) => (month === '2026-11' ? Promise.resolve('November') : december.promise));
    const { result, rerender } = open(load);
    await waitFor(() => expect(result.current.data).toBe('November'));

    rerender({ month: '2026-12' });
    expect(result.current).toMatchObject({ data: 'November', changing: true, loading: false, shown: '2026-11' });
    await december.answer('December');
    expect(result.current).toMatchObject({ data: 'December', changing: false, shown: '2026-12' });
  });

  it('shows the error of the new month, not the numbers of the one before', async () => {
    const load = vi.fn((month) => (month === '2026-11' ? Promise.resolve('November') : Promise.reject(new Error('no network'))));
    const { result, rerender } = open(load);
    await waitFor(() => expect(result.current.data).toBe('November'));

    rerender({ month: '2026-12' });
    await waitFor(() => expect(result.current.error).not.toBe(''));
    expect(result.current).toMatchObject({ data: null, changing: false, shown: '2026-12' });
  });

  it('is there at once when that month was open before', async () => {
    const { result, rerender } = open(vi.fn(async (month) => month));
    await waitFor(() => expect(result.current.data).toBe('2026-11'));
    rerender({ month: '2026-12' });
    await waitFor(() => expect(result.current.data).toBe('2026-12'));

    rerender({ month: '2026-11' });
    expect(result.current).toMatchObject({ data: '2026-11', changing: false, shown: '2026-11' });
  });
});

describe('useChoices: what a form offers', () => {
  const food = { _id: 'c1', name: 'Food' };

  it('leaves out what is new and still being saved, not what is being changed', async () => {
    const { result } = renderHook(() => useChoices(budgets(async () => [food, { _id: 'c2', name: 'Gym' }])));
    expect(result.current).toMatchObject({ data: null, loading: true });
    await waitFor(() => expect(result.current.data).toHaveLength(2));

    const saving = [{ ...food, saving: true }, { _id: 'new-7', name: 'Books', saving: true }];
    await act(async () => void patch(['budgets'], () => saving));
    expect(result.current.data).toEqual([saving[0]]);
  });

  it('says why there is nothing to choose, like useAnswer', async () => {
    const { result } = renderHook(() => useChoices(budgets(() => Promise.reject(new Error('no network')))));
    await waitFor(() => expect(result.current.error).toBe('Cannot reach the server. Please try again.'));
    expect(result.current.data).toBeNull();
  });
});

describe('preload', () => {
  it('asks for what a page will show, which then asks nothing', async () => {
    const load = vi.fn().mockResolvedValue(['a']);
    await act(async () => preload([budgets(load)]));
    const { result } = show(budgets(load));
    expect(result.current).toMatchObject({ data: ['a'], loading: false });

    preload([budgets(load)]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('shares its request with a page that opens before the answer is there', async () => {
    const first = slow();
    const load = vi.fn(() => first.promise);
    preload([budgets(load)]);
    const { result } = show(budgets(load));
    expect(result.current.loading).toBe(true);
    await first.answer(['a']);
    expect(result.current.data).toEqual(['a']);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('says nothing when it fails: the page asks for itself', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('no network')).mockResolvedValueOnce(['a']);
    await act(async () => preload([budgets(load)]));
    const { result } = show(budgets(load));
    await waitFor(() => expect(result.current.data).toEqual(['a']));
  });
});
