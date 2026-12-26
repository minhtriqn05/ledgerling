import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSave } from './useSave.js';

const toast = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock('../context/ToastContext.jsx', () => ({ useToast: () => toast }));

const refusal = { response: { data: { message: 'Category not found' } } };

// A request the test answers by itself
function slow() {
  const request = {};
  request.promise = new Promise((resolve, reject) => Object.assign(request, { resolve, reject }));
  return request;
}

const onDone = vi.fn();
const open = () => renderHook(() => useSave(onDone));
const start = () => open().result;

beforeEach(() => vi.clearAllMocks());

describe('useSave', () => {
  it('locks the form until the answer is there, and stays locked while the dialog closes', async () => {
    const request = slow();
    const form = start();
    act(() => void form.current.save(() => request.promise));
    expect(form.current).toMatchObject({ saving: true, away: false });
    expect(onDone).not.toHaveBeenCalled();

    await act(async () => request.resolve('saved'));
    expect(onDone).toHaveBeenCalledWith('saved');
    expect(form.current.saving).toBe(true);
  });

  it('with show, the change is on screen and the dialog out of sight before the request is sent', async () => {
    const order = [];
    const form = start();
    await act(() => form.current.save(async () => order.push('request'), () => order.push('show')));
    expect(order).toEqual(['show', 'request']);
    expect(form.current.away).toBe(true);
  });

  it('when the API refuses: takes the change back, says why, and the form is there again', async () => {
    const takeBack = vi.fn();
    const request = slow();
    const form = start();
    act(() => void form.current.save(() => request.promise, () => takeBack));
    expect(takeBack).not.toHaveBeenCalled();

    await act(async () => request.reject(refusal));
    expect(takeBack).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith('Category not found');
    expect(form.current).toMatchObject({ saving: false, away: false });
    expect(onDone).not.toHaveBeenCalled();
  });

  it('when the page was left before the answer: says that it was not saved, and can try again', async () => {
    const takeBack = vi.fn();
    const show = vi.fn(() => takeBack);
    const send = vi.fn().mockRejectedValueOnce(new Error('No answer')).mockResolvedValueOnce('saved');
    const { result, unmount } = open();
    let over;
    act(() => {
      over = result.current.save(send, show);
    });
    unmount();
    await act(() => over);
    expect(takeBack).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith('Your change was not saved. Cannot reach the server. Please try again.', {
      duration: 10000,
      action: { label: 'Try again', onClick: expect.any(Function) },
    });

    await act(() => toast.error.mock.lastCall[1].action.onClick());
    expect(show).toHaveBeenCalledTimes(2);
    expect(onDone).toHaveBeenCalledWith('saved');
  });

  it('does not offer to try again what the API has refused', async () => {
    const { result, unmount } = open();
    let over;
    act(() => {
      over = result.current.save(() => Promise.reject({ response: { ...refusal.response, status: 404 } }));
    });
    unmount();
    await act(() => over);
    expect(toast.error).toHaveBeenCalledWith('Your change was not saved. Category not found', undefined);
  });

  it('a change that cannot be shown fails like a request, and nothing is sent', async () => {
    const send = vi.fn();
    const form = start();
    await act(() => form.current.save(send, () => {
      throw new TypeError('no category');
    }));
    expect(send).not.toHaveBeenCalled();
    expect(form.current).toMatchObject({ saving: false, away: false });
    expect(toast.error).toHaveBeenCalledTimes(1);
  });
});
