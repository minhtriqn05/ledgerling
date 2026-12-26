import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { takeFromPages } from './patch.js';
import { usePagedAnswer } from './usePagedAnswer.js';

// Five transfers on three pages
const answer = (page, ids, meta) => ({ items: ids.map((_id) => ({ _id })), meta: { page, total: 5, totalPages: 3, ...meta } });
const ANSWERS = { 1: answer(1, ['a', 'b']), 2: answer(2, ['c', 'd']), 3: answer(3, ['e']) };

async function openPage(number, answers = ANSWERS) {
  const load = vi.fn((page) => Promise.resolve(answers[page]));
  const transfersOn = (page) => ({ key: ['transfers', page], load: () => load(page) });
  const { result } = renderHook(() => usePagedAnswer(transfersOn));
  await waitFor(() => expect(result.current.data).toEqual(answers[1]));
  act(() => result.current.setPage(number));
  return { result, load };
}

describe('usePagedAnswer', () => {
  it('keeps the page before on screen until the next one is there', async () => {
    const { result } = await openPage(2);
    expect(result.current).toMatchObject({ page: 2, data: ANSWERS[1], changing: true, loading: false });
    await waitFor(() => expect(result.current).toMatchObject({ data: ANSWERS[2], changing: false }));
  });

  it('opens the page before when the last row of a page goes, without saying that there is nothing', async () => {
    const { result, load } = await openPage(3);
    await waitFor(() => expect(result.current.data).toEqual(ANSWERS[3]));
    let arrive;
    load.mockReturnValue(new Promise((resolve) => (arrive = resolve)));
    await act(async () => void takeFromPages(['transfers'], 'e'));
    expect(result.current).toMatchObject({ page: 2, loading: true });
    await act(async () => arrive(ANSWERS[2]));
    expect(result.current).toMatchObject({ data: ANSWERS[2], loading: false });
  });

  it('opens the last page there is when another device deleted a lot', async () => {
    const { result, load } = await openPage(3, { ...ANSWERS, 3: answer(3, [], { total: 2, totalPages: 1 }) });
    await waitFor(() => expect(result.current.page).toBe(1));
    expect(result.current).toMatchObject({ data: ANSWERS[1], loading: false });
    expect(load).not.toHaveBeenCalledWith(2);
  });

  it('stays on the first page when nothing is left', async () => {
    const { result } = await openPage(1);
    await act(async () => void takeFromPages(['transfers'], 'a', 'b'));
    expect(result.current).toMatchObject({ page: 1, loading: false });
    expect(result.current.data.items).toEqual([]);
  });
});
