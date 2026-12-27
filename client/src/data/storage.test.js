import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { breakDb, closeDb, emptyDb, store, stored } from '../test/memoryDb.js';
import { KEEP_MS, queryClient } from './queryClient.ts';
import { adminStats, allGoals, allWallets, transactionsWith } from './queries.ts';
import { answersOwner, forgetAnswers, forgetCopy, keepAnswers, keepAnswersOf, restoreAnswers } from './storage.ts';
import { preload } from './useAnswer.ts';

vi.mock('idb', () => import('../test/memoryDb.js'));
// The browser has a moment right after what it is doing now
vi.mock('../utils/whenIdle.ts', () => ({ whenIdle: (run) => queueMicrotask(run) }));

const settled = () => vi.waitFor(() => expect(queryClient.isFetching()).toBe(0)).then(() => new Promise((done) => setTimeout(done)));
const kept = () => stored().map(({ key, data }) => [key, data]);

// The API answers a question of a page
async function answer(question, data) {
  preload([{ ...question, load: async () => data }]);
  await settled();
}

let stop;
beforeEach(() => {
  emptyDb();
  localStorage.setItem('token', 'mine');
  keepAnswersOf('ann');
  stop = keepAnswers();
});

afterEach(() => {
  stop();
  localStorage.clear();
  vi.useRealTimers();
});

describe('the copy of the answers on this device', () => {
  it('gets every answer of the API', async () => {
    await answer(allWallets, ['Cash']);
    expect(kept()).toEqual([[['wallets'], ['Cash']]]);
  });

  it('gets who is signed in and the number on the bell, which come with the answer about the session', async () => {
    queryClient.setQueryData(['me'], { _id: 'ann', name: 'Ann' });
    queryClient.setQueryData(['unread'], 3);
    await settled();
    expect(kept()).toEqual([
      [['me'], { _id: 'ann', name: 'Ann' }],
      [['unread'], 3],
    ]);
  });

  it('does not get a change that the API has not confirmed, a search, or what an admin sees of others', async () => {
    queryClient.setQueryData(['goals'], [{ _id: 'new-1', saving: true }]);
    await answer(transactionsWith({ q: 'lunch' }), { items: [] });
    await answer(adminStats, { totalUsers: 7 });
    expect(kept()).toEqual([]);
  });

  it('is not written any more after a log out in another tab', async () => {
    localStorage.removeItem('token');
    await answer(allWallets, ['Cash']);
    expect(kept()).toEqual([]);
  });

  it('goes on after the browser has closed the database (iOS does it to an app in the background)', async () => {
    await answer(allWallets, ['Cash']);
    closeDb();
    await answer(allGoals, ['Trip']);
    expect(kept()).toEqual([[['wallets'], ['Cash']], [['goals'], ['Trip']]]);
  });

  it('is not needed: a browser that refuses to keep it changes nothing for the page', async () => {
    breakDb();
    await answer(allWallets, ['Cash']);
    expect(queryClient.getQueryData(['wallets'])).toEqual(['Cash']);
    await expect(restoreAnswers()).resolves.toBeUndefined();
    await expect(forgetCopy()).resolves.toBeUndefined();
  });
});

describe('the start of the app', () => {
  const HOUR = 60 * 60 * 1000;
  const copyOf = (hash, age, owner = 'ann') => store({ hash, key: [hash], data: [hash], at: Date.now() - age, owner });

  it('puts the copy back: shown at once, and asked for again when its page opens', async () => {
    copyOf('wallets', HOUR);
    await restoreAnswers();
    expect(queryClient.getQueryData(['wallets'])).toEqual(['wallets']);
    expect(queryClient.getQueryState(['wallets']).isInvalidated).toBe(true);
  });

  it('throws away what is older than a week', async () => {
    copyOf('wallets', HOUR);
    copyOf('goals', KEEP_MS + HOUR);
    await restoreAnswers();
    expect(queryClient.getQueryData(['goals'])).toBeUndefined();
    await vi.waitFor(() => expect(kept()).toHaveLength(1));
  });

  it('never shows what belongs to somebody else, and throws it away', async () => {
    copyOf('wallets', HOUR, 'bob');
    copyOf('goals', HOUR);
    await restoreAnswers();
    expect(queryClient.getQueryData(['wallets'])).toBeUndefined();
    expect(queryClient.getQueryData(['goals'])).toEqual(['goals']);
    await vi.waitFor(() => expect(kept()).toHaveLength(1));
  });

  it('shows nothing to somebody who is not signed in', async () => {
    copyOf('wallets', HOUR);
    localStorage.removeItem('token');
    await restoreAnswers();
    expect(queryClient.getQueryData(['wallets'])).toBeUndefined();
  });

  it('deletes the answers that older versions of the app kept in the service worker', async () => {
    const remove = vi.fn().mockResolvedValue(true);
    vi.stubGlobal('caches', { delete: remove });
    keepAnswers()();
    expect(remove).toHaveBeenCalledWith('ledgerling-api');
    vi.unstubAllGlobals();
  });
});

describe('whose answers they are', () => {
  beforeEach(async () => {
    await answer(allWallets, ['Cash of Ann']);
  });

  it('goes with the person: another account starts with nothing', async () => {
    keepAnswersOf('bob');
    expect(queryClient.getQueryData(['wallets'])).toBeUndefined();
    await vi.waitFor(() => expect(kept()).toEqual([]));
  });

  it('stays when the same person signs in again', () => {
    keepAnswersOf('ann');
    expect(queryClient.getQueryData(['wallets'])).toEqual(['Cash of Ann']);
    expect(kept()).toHaveLength(1);
  });

  it('a log out deletes everything', async () => {
    await forgetAnswers();
    expect(queryClient.getQueryData(['wallets'])).toBeUndefined();
    expect(kept()).toEqual([]);
    expect(localStorage.getItem('ledgerling.cacheOwner')).toBeNull();
  });

  it('a session that is over deletes the copy, and leaves what is on screen', async () => {
    await forgetCopy();
    expect(queryClient.getQueryData(['wallets'])).toEqual(['Cash of Ann']);
    expect(kept()).toEqual([]);
  });

  it('says whose answers these are: nobody after a log out, still the same person after a session that expired', async () => {
    expect(answersOwner()).toBe('ann');
    await forgetCopy();
    expect(answersOwner()).toBe('ann');
    keepAnswersOf('bob');
    expect(answersOwner()).toBe('bob');
    await forgetAnswers();
    expect(answersOwner()).toBeNull();
  });
});
