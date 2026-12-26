import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UNDO_MS, deleteLater, deleteWaiting, finishDeletions, leaveDeletions, undoDeletion, useDeletedIds } from './deletions.js';
import { queryClient } from './queryClient.js';
import { useTransactionList } from './useTransactionList.js';

const deleteTransaction = vi.hoisted(() => vi.fn());
vi.mock('../api/transactions.js', () => ({ deleteTransaction }));

const onError = vi.fn();
const remove = (id) => act(() => deleteLater(id, onError));
const undo = (id) => act(() => undoDeletion(id));
const wait = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));
const hidden = () => renderHook(() => useDeletedIds()).result;
const refusal = (status) => Object.assign(new Error('refused'), { response: { status } });
// What the device remembers, for the next start of the app
const onDevice = () => Object.keys(localStorage).map((key) => key.replace('ledgerling.deleting.', ''));

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  onError.mockReset();
  deleteTransaction.mockReset();
  deleteTransaction.mockResolvedValue({});
});

// Nothing waits for the next test
afterEach(async () => {
  deleteTransaction.mockResolvedValue({});
  act(leaveDeletions);
  act(() => finishDeletions(onError));
  await wait(0);
  vi.useRealTimers();
});

describe('deleting a transaction with Undo', () => {
  it('hides it at once and does not call the API yet', async () => {
    const ids = hidden();
    remove('a');
    expect(ids.current.has('a')).toBe(true);

    await wait(UNDO_MS - 1);
    expect(deleteTransaction).not.toHaveBeenCalled();
  });

  it('calls the API after 5 seconds, and keeps it hidden until the API has answered', async () => {
    let answer;
    deleteTransaction.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const ids = hidden();
    remove('a');
    await wait(5000);
    expect(deleteTransaction).toHaveBeenCalledWith('a');
    expect(ids.current.has('a')).toBe(true);
    // It is too late for Undo now
    undo('a');
    expect(ids.current.has('a')).toBe(true);

    await act(async () => answer({}));
    expect(ids.current.has('a')).toBe(false);
    expect(onError).not.toHaveBeenCalled();
  });

  it('Undo shows it again and the API is never called', async () => {
    const ids = hidden();
    remove('a');
    undo('a');
    expect(ids.current.has('a')).toBe(false);

    await wait(UNDO_MS * 2);
    expect(deleteTransaction).not.toHaveBeenCalled();
  });

  it('shows it again and reports the error when the API refuses', async () => {
    const error = new Error('boom');
    deleteTransaction.mockRejectedValue(error);
    const ids = hidden();
    remove('a');
    await wait(UNDO_MS);

    expect(onError).toHaveBeenCalledWith(error);
    expect(ids.current.has('a')).toBe(false);
  });

  it('is happy when it is gone already: somebody deleted it on another device', async () => {
    deleteTransaction.mockRejectedValue(refusal(404));
    const ids = hidden();
    remove('a');
    await wait(UNDO_MS);
    expect(ids.current.has('a')).toBe(false);
    expect(onError).not.toHaveBeenCalled();
  });

  it('is on the device until the API has answered, or until Undo', async () => {
    let answer;
    deleteTransaction.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    remove('a');
    remove('b');
    expect(onDevice()).toEqual(['a', 'b']);
    undo('b');
    await wait(UNDO_MS);
    expect(onDevice()).toEqual(['a']);
    await act(async () => answer({}));
    expect(onDevice()).toEqual([]);
  });

  it('counts down each one on its own', async () => {
    const ids = hidden();
    remove('a');
    await wait(2000);
    remove('b');
    expect([...ids.current]).toEqual(['a', 'b']);

    await wait(3000); // a is due, b is not
    expect(deleteTransaction.mock.calls).toEqual([['a']]);

    undo('b');
    await wait(5000);
    expect(deleteTransaction).toHaveBeenCalledTimes(1);
  });

  it('starts one countdown when it is deleted twice', async () => {
    remove('a');
    remove('a');
    await wait(UNDO_MS);
    expect(deleteTransaction).toHaveBeenCalledTimes(1);
  });

  it('goes on when the page is left: nobody listens, and it is still deleted, or undone', async () => {
    const { unmount } = renderHook(() => useDeletedIds());
    remove('a');
    remove('b');
    unmount();
    undo('b');
    await wait(UNDO_MS);
    expect(deleteTransaction.mock.calls).toEqual([['a']]);
  });
});

describe('the end of the page or the session', () => {
  it('closing the tab deletes now what still waits', async () => {
    remove('a');
    await act(async () => window.dispatchEvent(new Event('pagehide')));
    expect(deleteTransaction.mock.calls).toEqual([['a']]);
  });

  it('a log out deletes now what still waits, once', async () => {
    remove('a');
    remove('b');
    undo('b');
    await act(async () => deleteWaiting());
    expect(deleteTransaction.mock.calls).toEqual([['a']]);

    await wait(UNDO_MS * 2);
    expect(deleteTransaction).toHaveBeenCalledTimes(1);
  });

  it('a log out with nothing to delete asks nothing, and one without the network leaves it to the next session', async () => {
    await act(async () => deleteWaiting());
    expect(deleteTransaction).not.toHaveBeenCalled();

    deleteTransaction.mockRejectedValue(new Error('offline'));
    remove('a');
    await act(async () => expect(deleteWaiting).not.toThrow());
    expect(onError).not.toHaveBeenCalled();
    expect(onDevice()).toEqual(['a']);

    deleteTransaction.mockResolvedValue({});
    act(() => finishDeletions(onError));
    await wait(0);
    expect(deleteTransaction).toHaveBeenCalledTimes(2);
    expect(onDevice()).toEqual([]);
  });

  it('a log out while the API refuses says so, and shows it again', async () => {
    const error = refusal(409);
    deleteTransaction.mockRejectedValue(error);
    const ids = hidden();
    remove('a');
    await act(async () => deleteWaiting());
    expect(onError).toHaveBeenCalledWith(error);
    expect(ids.current.has('a')).toBe(false);
  });

  it('the time is up while the "Session expired" dialog is open: the next session deletes it', async () => {
    const ids = hidden();
    deleteTransaction.mockRejectedValue(refusal(401));
    remove('a');
    await wait(UNDO_MS);
    expect(onError).not.toHaveBeenCalled();
    expect(ids.current.has('a')).toBe(true);

    deleteTransaction.mockResolvedValue({});
    act(() => finishDeletions(onError));
    await wait(0);
    expect(deleteTransaction).toHaveBeenCalledTimes(2);
    expect(ids.current.has('a')).toBe(false);
  });

  it('a session that is over deletes nothing, because the API would refuse: the next one does', async () => {
    const ids = hidden();
    remove('a');
    act(leaveDeletions);
    await wait(UNDO_MS * 2);
    expect(deleteTransaction).not.toHaveBeenCalled();
    expect(ids.current.has('a')).toBe(true);

    act(() => finishDeletions(onError));
    await wait(0);
    expect(deleteTransaction.mock.calls).toEqual([['a']]);
    expect(ids.current.has('a')).toBe(false);
  });
});

describe('a page that ended before the API heard of a deletion (a phone closes it without a word)', () => {
  const left = (id, time) => localStorage.setItem(`ledgerling.deleting.${id}`, time);
  // The same device, and nothing in memory
  async function startAgain() {
    vi.resetModules();
    const next = await import('./deletions.js');
    const { result: ids } = renderHook(() => next.useDeletedIds());
    const finish = async () => {
      act(() => next.finishDeletions(onError));
      await wait(0);
    };
    return { ids, finish };
  }

  it('the next start does not show the transaction again, and deletes it', async () => {
    left('a', Date.now() - 1000);
    const { ids, finish } = await startAgain();
    expect([...ids.current]).toEqual(['a']);
    await finish();
    expect(deleteTransaction.mock.calls).toEqual([['a']]);
    expect([...ids.current]).toEqual([]);
    expect(onDevice()).toEqual([]);
  });

  it('leaves alone what still counts down in another tab', async () => {
    left('a', Date.now() + 1000);
    const { ids, finish } = await startAgain();
    await finish();
    expect([...ids.current]).toEqual([]);
    expect(deleteTransaction).not.toHaveBeenCalled();
    expect(onDevice()).toEqual(['a']);
  });

  it.each([
    ['there is no answer', new Error('offline')],
    ['the server fails', refusal(500)],
    ['the session is over', refusal(401)],
  ])('tries again at the start after that when %s', async (_reason, error) => {
    left('a', Date.now());
    deleteTransaction.mockRejectedValue(error);
    const { ids, finish } = await startAgain();
    await finish();
    expect([...ids.current]).toEqual(['a']);
    expect(onDevice()).toEqual(['a']);
    expect(onError).not.toHaveBeenCalled();
  });

  it('shows the transaction again and says why when the API refuses', async () => {
    left('a', Date.now());
    const error = refusal(409);
    deleteTransaction.mockRejectedValue(error);
    const { ids, finish } = await startAgain();
    await finish();
    expect(onError).toHaveBeenCalledWith(error);
    expect([...ids.current]).toEqual([]);
    expect(onDevice()).toEqual([]);
  });
});

describe('useTransactionList', () => {
  const question = { key: ['transactions', { month: '2026-12' }], load: vi.fn() };
  const open = () => renderHook(() => useTransactionList(question)).result;
  const ids = ({ current }) => current.data.items.map(({ _id }) => _id);

  beforeEach(() => {
    queryClient.setQueryData(question.key, { items: [{ _id: 'a' }, { _id: 'b' }], meta: { total: 12 } });
  });

  it('leaves out what waits for its Undo, also in the number of transactions', () => {
    const list = open();
    remove('a');
    expect(ids(list)).toEqual(['b']);
    expect(list.current.data.meta.total).toBe(11);
    undo('a');
    expect(ids(list)).toEqual(['a', 'b']);
    expect(list.current.data.meta.total).toBe(12);
  });

  it('does not show it again for a moment between the answer and the new list', async () => {
    const list = open();
    remove('a');
    await wait(UNDO_MS);
    expect(ids(list)).toEqual(['b']);
    expect(list.current.data.meta.total).toBe(11);
  });
});
