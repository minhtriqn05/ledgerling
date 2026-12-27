import { beforeEach, describe, expect, it } from 'vitest';
import { keepUnread, showAllRead, showDeleted, showRead, showUnread } from './notifications.ts';
import { queryClient } from './queryClient.ts';

const budget = { _id: 'n1', read: false };
const weekly = { _id: 'n2', read: false };
const old = { _id: 'n3', read: true };
const PAGE = ['notifications', { page: 1 }];
const DROPDOWN = ['notifications', { limit: 8 }];

const onBell = () => queryClient.getQueryData(['unread']);
const read = (key) => queryClient.getQueryData(key).items.map((item) => item.read);

beforeEach(() => {
  queryClient.setQueryData(['unread'], 2);
  queryClient.setQueryData(PAGE, { items: [budget, weekly, old], meta: { total: 3 } });
  queryClient.setQueryData(DROPDOWN, { items: [budget, weekly], meta: {} });
});

describe('the number that comes with a list of notifications', () => {
  const list = (unread) => ({ items: [], meta: { unreadNotifications: unread } });
  const ask = (load) => queryClient.fetchQuery({ queryKey: PAGE, queryFn: load, staleTime: 0 });

  it('goes to the bell', async () => {
    await ask(async () => list(5));
    expect(onBell()).toBe(5);
  });

  it('does not, when the list was given up: the person logged out meanwhile', async () => {
    let answer;
    const asked = ask(() => new Promise((resolve) => (answer = resolve))).catch(() => {});
    queryClient.clear();
    answer(list(5));
    await asked;
    expect(onBell()).toBeUndefined();
  });

  it('is left alone by a list of an older API, which does not say it', async () => {
    await ask(async () => ({ items: [], meta: {} }));
    expect(onBell()).toBe(2);
  });
});

describe('the notifications among the kept answers', () => {
  it('one that is read: on the page, in the dropdown and in the number on the bell', () => {
    const undo = showRead('n1');
    expect(onBell()).toBe(1);
    expect(read(PAGE)).toEqual([true, false, true]);
    expect(read(DROPDOWN)).toEqual([true, false]);

    undo();
    expect(onBell()).toBe(2);
    expect(read(PAGE)).toEqual([false, false, true]);
  });

  it('all of them are read', () => {
    const undo = showAllRead();
    expect(onBell()).toBe(0);
    expect(read(PAGE)).toEqual([true, true, true]);
    undo();
    expect(onBell()).toBe(2);
  });

  it('one that is deleted counts on the bell only when it was unread', () => {
    showDeleted(old);
    expect(onBell()).toBe(2);
    showDeleted(budget);
    expect(onBell()).toBe(1);
    expect(queryClient.getQueryData(PAGE)).toEqual({ items: [weekly], meta: { total: 1 } });
    expect(queryClient.getQueryData(DROPDOWN).items).toEqual([weekly]);
  });

  it('the number never goes below zero', () => {
    keepUnread(0);
    showRead('n1');
    expect(onBell()).toBe(0);
  });

  it('a number that did not come (an older API) changes nothing', () => {
    keepUnread(undefined);
    expect(onBell()).toBe(2);
    showUnread((count) => count + 1);
    expect(onBell()).toBe(3);
  });
});
