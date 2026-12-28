import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { queryClient } from '../data/queryClient.ts';
import { stableKey } from '../data/patch.ts';
import { useAnswer } from '../data/useAnswer.ts';
import { UNDO_MS, added, addedQuickly, deleteLater, edited, keepMine, takeTheirs, tryAgain } from './actions.ts';
import { leftBehind } from './leftBehind.ts';
import { closeOutbox, emptyOutbox, openOutbox, waitingEntries } from './outbox.ts';
import { needDecision } from './queue.ts';
import { flush, flushWhenPossible, sendHeld } from './sender.ts';

const api = vi.hoisted(() => ({ createTransaction: vi.fn(), updateTransaction: vi.fn(), deleteTransaction: vi.fn() }));
vi.mock('../api/transactions.ts', () => api);

// The device: what is on it is still there when the app starts again
const device = vi.hoisted(() => ({ lists: new Map(), broken: false, writing: null }));
vi.mock('./device.ts', () => ({
  async changeOnDevice(owner, change) {
    if (device.broken) return null;
    await device.writing;
    const before = structuredClone(device.lists.get(owner) ?? []);
    const entries = change ? change(before) : before;
    device.lists.set(owner, structuredClone(entries));
    return entries;
  },
}));

const food = { _id: 'c1', name: 'Food', type: 'expense' };
const cash = { _id: 'w1', name: 'Cash' };
const noon = (day) => `${day}T05:00:00.000Z`;
const row = (_id, day, more) => ({ _id, date: noon(day), type: 'expense', category: food, wallet: cash, tags: [], amount: 1000, note: '', version: 1, ...more });
const lunch = { category: food, wallet: cash, amount: 45000, note: 'Lunch', tags: ['work'], date: noon('2026-12-20') };
const refusal = (status, data = {}) => Object.assign(new Error('refused'), { response: { status, data } });
const noAnswer = new Error('No answer from the API');
const HOW = expect.objectContaining({ kept: true });

const QUESTION = { key: ['transactions', { month: '2026-12' }], load: vi.fn(() => new Promise(() => {})) };
const wait = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));
const onError = vi.fn();

function answer(...items) {
  queryClient.setQueryData(QUESTION.key, { items, meta: { total: items.length } });
}
function open() {
  const { result } = renderHook(() => useAnswer(QUESTION));
  return {
    rows: () => result.current.data.items,
    ids: () => result.current.data.items.map(({ _id }) => (_id.startsWith('new-') ? 'NEW' : _id)),
    total: () => result.current.data.meta.total,
  };
}
// The way useSave does it: on screen first, then the request
async function save({ show, send }) {
  let undo;
  act(() => (undo = show()));
  return send().catch((error) => {
    act(undo);
    throw error;
  });
}
const takeNew = async (body) => row('t9', '2026-12-20', { amount: body.amount, note: body.note, version: 0 });
// Returns what lets the device finish
function slowDevice() {
  let finish;
  device.writing = new Promise((resolve) => (finish = resolve));
  return finish;
}
function network(online) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
  api.createTransaction.mockImplementation(online ? takeNew : () => Promise.reject(noAnswer));
}

beforeEach(async () => {
  vi.useFakeTimers({ now: new Date('2026-12-24T05:00:00.000Z') });
  localStorage.setItem('token', 'mine');
  localStorage.setItem('ledgerling.cacheOwner', 'me');
  device.lists.clear();
  device.broken = false;
  device.writing = null;
  onError.mockReset();
  Object.values(api).forEach((call) => call.mockReset());
  api.createTransaction.mockImplementation(takeNew);
  api.updateTransaction.mockImplementation(async (id, { version, ...changes }) => row(id, '2026-12-20', { ...changes, version: version + 1 }));
  api.deleteTransaction.mockResolvedValue(null);
  answer(row('t3', '2026-12-24'), row('t2', '2026-12-20'));
  await wait(10);
});

afterEach(async () => {
  await act(emptyOutbox);
  await wait(60 * 1000);
  vi.restoreAllMocks();
  vi.useRealTimers();
  localStorage.clear();
});

describe('adding', () => {
  it('is on screen at once, and its answer takes its place without a jump', async () => {
    const list = open();
    const saving = save(addedQuickly(lunch));
    expect(list.ids()).toEqual(['t3', 'NEW', 't2']);
    expect(list.total()).toBe(3);
    const [, shown] = list.rows();
    expect(shown).toMatchObject({ amount: 45000, type: 'expense', saving: true });

    await wait(0);
    expect(await saving).toMatchObject({ _id: 't9' });
    expect(api.createTransaction).toHaveBeenCalledExactlyOnceWith(
      { categoryId: 'c1', walletId: 'w1', amount: 45000, note: 'Lunch', tags: ['work'], date: noon('2026-12-20'), clientId: shown._id.slice(4) },
      HOW
    );
    expect(list.ids()).toEqual(['t3', 't9', 't2']);
    expect(stableKey({ _id: 't9' })).toBe(shown._id);
  });

  it('goes back to the form when the API refuses, and leaves nothing behind', async () => {
    const list = open();
    const error = refusal(400, { code: 'AMOUNT_INVALID' });
    api.createTransaction.mockRejectedValue(error);
    const saving = expect(save(addedQuickly(lunch))).rejects.toBe(error);
    await wait(0);
    await saving;
    expect(list.ids()).toEqual(['t3', 't2']);
    expect(waitingEntries()).toEqual([]);
  });

  it('does not keep the person waiting for a server that sleeps: it stays on the device and goes again until it is taken', async () => {
    const list = open();
    api.createTransaction.mockRejectedValue(noAnswer);
    const saving = save(addedQuickly(lunch));
    await wait(2500);
    expect(await saving).toMatchObject({ waiting: true });
    expect(list.rows()[1]).toMatchObject({ waiting: true });
    expect(device.lists.get('me')).toHaveLength(1);

    api.createTransaction.mockImplementation(async () => row('t9', '2026-12-20'));
    await wait(30 * 1000);
    expect(list.ids()).toEqual(['t3', 't9', 't2']);
    expect(list.rows()[1].waiting).toBeUndefined();
    const sent = api.createTransaction.mock.calls.map(([{ clientId }]) => clientId);
    expect(sent.length).toBeGreaterThan(1);
    expect(new Set(sent).size).toBe(1);
  });

  it('three without a network are three, in their order, when it is back', async () => {
    const list = open();
    network(false);
    for (const amount of [1000, 2000, 3000]) {
      const saving = save(addedQuickly({ ...lunch, amount }));
      await wait(1);
      expect(await saving).toMatchObject({ waiting: true });
    }
    expect(list.total()).toBe(5);

    let next = 0;
    network(true);
    api.createTransaction.mockReset();
    api.createTransaction.mockImplementation(async ({ amount }) => row(`s${++next}`, '2026-12-20', { amount }));
    await act(flush);
    await wait(60 * 1000);
    expect(api.createTransaction.mock.calls.map(([{ amount }]) => amount)).toEqual([1000, 2000, 3000]);
    expect(list.total()).toBe(5);
    expect(list.rows().every(({ waiting }) => !waiting)).toBe(true);
  });

  it('that was deleted again before it was sent never reaches the API', async () => {
    network(false);
    const list = open();
    await act(async () => void save(added({ type: 'expense', ...lunch }, { categoryId: 'c1', amount: 45000 })));
    await wait(10);
    act(() => void deleteLater(list.rows()[1], onError));
    expect(list.ids()).toEqual(['t3', 't2']);
    api.createTransaction.mockClear();
    network(true);
    await wait(UNDO_MS * 2);
    await act(flush);
    expect(api.createTransaction).not.toHaveBeenCalled();
    expect(api.deleteTransaction).not.toHaveBeenCalled();
  });
});

describe('the network goes while the answer is on its way', () => {
  // The API has saved it, and the phone never hears of it
  async function losesTheAnswer(list) {
    network(true);
    api.createTransaction.mockImplementation(async () => {
      network(false);
      throw noAnswer;
    });
    void save(addedQuickly(lunch));
    await wait(10);
    return list.rows()[1];
  }

  it('an edit made meanwhile is a change of its own, and is not lost', async () => {
    const saved = await losesTheAnswer(open());
    void save(edited(saved, { amount: 500000 }, { amount: 500000 }));
    await wait(10);
    network(true);
    await wait(60 * 1000);
    expect(api.createTransaction.mock.lastCall[0].amount).toBe(45000);
    expect(api.updateTransaction).toHaveBeenCalledWith('t9', { amount: 500000, version: 0 }, HOW);
  });

  it('a deletion made meanwhile reaches the API too', async () => {
    const saved = await losesTheAnswer(open());
    act(() => void deleteLater(saved, onError));
    await wait(UNDO_MS + 100);
    network(true);
    await wait(60 * 1000);
    expect(api.deleteTransaction).toHaveBeenCalledWith('t9', HOW);
  });
});

describe('after the app was closed', () => {
  // The memory is empty, the device is not
  async function startAgain() {
    closeOutbox();
    await act(() => openOutbox());
  }

  it('it is all there again, and is sent with the name it had: the API saves it once', async () => {
    const list = open();
    api.createTransaction.mockRejectedValue(noAnswer);
    void save(addedQuickly(lunch));
    await wait(100);
    const [[{ clientId }]] = api.createTransaction.mock.calls;
    await startAgain();
    expect(list.rows()[1]).toMatchObject({ amount: 45000, waiting: true });

    api.createTransaction.mockResolvedValue(row('t9', '2026-12-20'));
    await act(flush);
    await wait(60 * 1000);
    expect(api.createTransaction.mock.lastCall[0].clientId).toBe(clientId);
    expect(list.ids()).toEqual(['t3', 't9', 't2']);
  });

  it('a log out leaves nothing on the device that the API has', async () => {
    void save(addedQuickly(lunch));
    await wait(100);
    expect(device.lists.get('me')).toMatchObject([{ state: 'sent' }]);
    closeOutbox();
    await wait(10);
    expect(device.lists.get('me')).toEqual([]);
  });

  it('nothing of one person is shown to another one, nor sent for them', async () => {
    const list = open();
    network(false);
    void save(addedQuickly(lunch));
    await wait(10);
    api.createTransaction.mockClear();
    network(true);

    closeOutbox();
    localStorage.setItem('ledgerling.cacheOwner', 'you');
    await act(() => openOutbox());
    await act(flush);
    expect(list.ids()).toEqual(['t3', 't2']);
    expect(api.createTransaction).not.toHaveBeenCalled();

    localStorage.setItem('ledgerling.cacheOwner', 'me');
    await startAgain();
    await act(flush);
    await wait(60 * 1000);
    expect(api.createTransaction).toHaveBeenCalledTimes(1);
  });

  it('a session that is over keeps everything for the next login', async () => {
    api.createTransaction.mockImplementation(async () => {
      localStorage.removeItem('token');
      throw refusal(401);
    });
    void save(addedQuickly(lunch));
    await wait(60 * 1000);
    expect(api.createTransaction).toHaveBeenCalledTimes(1);
    expect(device.lists.get('me')).toHaveLength(1);

    localStorage.setItem('token', 'a new one');
    api.createTransaction.mockResolvedValue(row('t9', '2026-12-20'));
    await act(flush);
    await wait(60 * 1000);
    expect(api.createTransaction).toHaveBeenCalledTimes(2);
  });

  it('a browser that keeps nothing still sends it, and asks before the page is closed', async () => {
    device.broken = true;
    api.createTransaction.mockRejectedValue(noAnswer);
    void save(addedQuickly(lunch));
    await wait(100);
    const leaving = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(true);
  });
});

describe('editing', () => {
  it('is on screen at once and names the version it was made from', async () => {
    const list = open();
    const before = list.rows()[1];
    const saving = save(edited(before, { note: 'Tea' }, { note: 'Tea' }));
    expect(list.rows()[1]).toMatchObject({ note: 'Tea', saving: true });
    await wait(0);
    await saving;
    expect(api.updateTransaction).toHaveBeenCalledExactlyOnceWith('t2', { note: 'Tea', version: 1 }, HOW);
    expect(list.rows()[1]).toMatchObject({ note: 'Tea', version: 2 });
  });

  it('of a new one that waits goes along with it', async () => {
    network(false);
    const list = open();
    void save(addedQuickly(lunch));
    await wait(10);
    void save(edited(list.rows()[1], { amount: 50000 }, { amount: 50000 }));
    await wait(10);
    expect(list.rows()[1]).toMatchObject({ amount: 50000 });
    api.createTransaction.mockClear();
    network(true);
    await act(flush);
    await wait(60 * 1000);
    expect(api.createTransaction).toHaveBeenCalledTimes(1);
  });

  // Somebody changed it on another device while this one had no answer
  async function conflict(theirs, code = 'VERSION_CONFLICT') {
    const list = open();
    network(false);
    api.updateTransaction.mockRejectedValueOnce(noAnswer);
    api.updateTransaction.mockRejectedValueOnce(refusal(theirs ? 409 : 404, { code, data: theirs }));
    void save(edited(list.rows()[1], { note: 'Mine' }, { note: 'Mine' }));
    await wait(10);
    network(true);
    await wait(60 * 1000);
    const [entry] = needDecision(waitingEntries());
    return { list, entry };
  }

  it('that meets a newer version writes over nothing: both are kept for the person', async () => {
    const { list, entry } = await conflict(row('t2', '2026-12-20', { note: 'Theirs', version: 5 }));
    expect(entry).toMatchObject({ state: 'conflict', after: { note: 'Mine' }, theirs: { note: 'Theirs' } });
    expect(list.rows()[1].note).toBe('');

    api.updateTransaction.mockClear();
    act(() => keepMine(entry));
    await wait(100);
    expect(api.updateTransaction).toHaveBeenCalledExactlyOnceWith('t2', { note: 'Mine', version: 5 }, HOW);
    expect(needDecision(waitingEntries())).toEqual([]);
  });

  it('is dropped when the person takes the other version', async () => {
    const { entry } = await conflict(row('t2', '2026-12-20', { note: 'Theirs', version: 5 }));
    act(() => takeTheirs(entry));
    expect(waitingEntries()).toEqual([]);
  });

  it('of one that was deleted elsewhere can be saved as a new one', async () => {
    const { entry } = await conflict(undefined, 'TRANSACTION_NOT_FOUND');
    expect(entry).toMatchObject({ state: 'conflict', theirs: null });
    act(() => keepMine(entry));
    await wait(100);
    expect(api.createTransaction).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ categoryId: 'c1', walletId: 'w1', note: 'Mine' }), HOW);
  });

  it('is not a conflict when the API has it already and only its answer was lost', async () => {
    const { entry } = await conflict(row('t2', '2026-12-20', { note: 'Mine', version: 2 }));
    expect(entry).toBeUndefined();
  });

  it('that is refused for another reason waits for the person, who can try again', async () => {
    open();
    network(false);
    api.updateTransaction.mockRejectedValueOnce(noAnswer);
    api.updateTransaction.mockRejectedValueOnce(refusal(400, { code: 'CATEGORY_NOT_FOUND' }));
    void save(edited(row('t2', '2026-12-20'), { note: 'Mine' }, { note: 'Mine' }));
    await wait(10);
    network(true);
    await wait(60 * 1000);
    const [entry] = needDecision(waitingEntries());
    expect(entry).toMatchObject({ state: 'refused', problem: { code: 'CATEGORY_NOT_FOUND' } });
    act(() => tryAgain(entry));
    await wait(100);
    expect(api.updateTransaction).toHaveBeenCalledTimes(3);
    expect(needDecision(waitingEntries())).toEqual([]);
  });
});

describe('deleting with Undo', () => {
  const remove = (transaction) => {
    let undo;
    act(() => (undo = deleteLater(transaction, onError)));
    return () => act(undo);
  };
  const [a, b] = [row('t3', '2026-12-24'), row('t2', '2026-12-20')];

  it('takes it off the screen at once, also in the number of transactions, and does not call the API yet', async () => {
    const list = open();
    remove(a);
    expect(list.ids()).toEqual(['t2']);
    expect(list.total()).toBe(1);
    await wait(UNDO_MS - 1);
    expect(api.deleteTransaction).not.toHaveBeenCalled();
  });

  it('calls the API after 5 seconds. Then it is too late for Undo, and it does not come back between the answer and the new list', async () => {
    const list = open();
    const undo = remove(a);
    await wait(UNDO_MS + 100);
    expect(api.deleteTransaction).toHaveBeenCalledExactlyOnceWith('t3', HOW);
    undo();
    expect(list.ids()).toEqual(['t2']);
    expect(onError).not.toHaveBeenCalled();
  });

  it('Undo shows it again and the API is never called', async () => {
    const list = open();
    remove(a)();
    expect(list.ids()).toEqual(['t3', 't2']);
    await wait(UNDO_MS * 2);
    expect(api.deleteTransaction).not.toHaveBeenCalled();
  });

  it('shows it again and reports the error when the API refuses', async () => {
    const list = open();
    const error = refusal(409, { code: 'GOAL_LOCKED' });
    api.deleteTransaction.mockRejectedValue(error);
    remove(a);
    await wait(UNDO_MS + 100);
    expect(onError).toHaveBeenCalledWith(error);
    expect(list.ids()).toEqual(['t3', 't2']);
  });

  it('is happy when it is gone already: somebody deleted it on another device', async () => {
    const list = open();
    api.deleteTransaction.mockRejectedValue(refusal(404, { code: 'TRANSACTION_NOT_FOUND' }));
    remove(a);
    await wait(UNDO_MS + 100);
    expect(list.ids()).toEqual(['t2']);
    expect(onError).not.toHaveBeenCalled();
  });

  it('counts down each one on its own, and one that is deleted twice once', async () => {
    remove(a);
    await wait(2000);
    const undo = remove(b);
    remove(a);
    await wait(3100);
    expect(api.deleteTransaction.mock.calls.map(([id]) => id)).toEqual(['t3']);
    undo();
    await wait(UNDO_MS * 2);
    expect(api.deleteTransaction).toHaveBeenCalledTimes(1);
  });

  it('closing the page sends now what still waits, and the next start hears that it is gone', async () => {
    const list = open();
    const stop = flushWhenPossible();
    remove(a);
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(api.deleteTransaction).toHaveBeenCalledExactlyOnceWith('t3', HOW);
    stop();

    closeOutbox();
    await wait(UNDO_MS);
    api.deleteTransaction.mockRejectedValue(refusal(404, { code: 'TRANSACTION_NOT_FOUND' }));
    await act(() => openOutbox());
    expect(list.ids()).toEqual(['t2']);
    await act(flush);
    expect(list.ids()).toEqual(['t2']);
    expect(needDecision(waitingEntries())).toEqual([]);
  });

  it('a page that is closed before the device has written the change down loses nothing', async () => {
    const list = open();
    const written = slowDevice();
    act(() => void added(lunch, lunch).show());
    expect(list.ids()).toContain('NEW');
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(device.lists.get('me') ?? []).toEqual([]);

    // The next start, with nothing in memory and nothing in the database
    device.writing = null;
    vi.resetModules();
    const next = await import('./outbox.ts');
    await next.openOutbox();
    expect(next.waitingEntries()).toMatchObject([{ kind: 'create', state: 'waiting', body: { note: 'Lunch', amount: 45000 } }]);
    expect(device.lists.get('me')).toHaveLength(1);

    // It is taken over once, and a start after that finds it in the database alone
    await next.openOutbox();
    expect(next.waitingEntries()).toHaveLength(1);
    expect(localStorage.getItem('ledgerling.outboxLeft')).toBeNull();
    written();
    await wait(0);
  });

  it('what a page left behind is nobody else\'s, and a page that comes back forgets it', async () => {
    const written = slowDevice();
    act(() => void added(lunch, lunch).show());
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(leftBehind('me')).toHaveLength(1);
    expect(leftBehind('somebody else')).toEqual([]);

    written();
    await wait(0);
    expect(leftBehind('me')).toEqual([]);
    expect(waitingEntries()).toHaveLength(1);
  });

  it('closing the page leaves the deletions of another tab alone: its Undo still works', async () => {
    device.lists.set('me', [{ id: 'theirs', owner: 'me', kind: 'delete', transactionId: 't2', before: row('t2', '2026-12-20'), state: 'held', due: Date.now() + UNDO_MS }]);
    await act(() => openOutbox(false));
    act(sendHeld);
    expect(api.deleteTransaction).not.toHaveBeenCalled();
  });

  it('without a session nothing is sent when the page closes', () => {
    remove(a);
    localStorage.removeItem('token');
    act(sendHeld);
    expect(api.deleteTransaction).not.toHaveBeenCalled();
  });

  it.each([
    ['there is no answer', noAnswer],
    ['the server fails', refusal(500)],
  ])('tries again when %s, and it stays off the screen', async (_reason, error) => {
    const list = open();
    api.deleteTransaction.mockRejectedValueOnce(error);
    remove(a);
    await wait(UNDO_MS + 100);
    expect(list.ids()).toEqual(['t2']);
    await wait(60 * 1000);
    expect(api.deleteTransaction).toHaveBeenCalledTimes(2);
    expect(onError).not.toHaveBeenCalled();
  });
});
