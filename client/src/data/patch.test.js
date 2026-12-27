import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  changeIn, forget, isNew, joined, keep, nowCalled, pageWithout, patch, savedIn, stableKey, takeFrom, takeFromPages, temporaryId,
} from './patch.ts';
import { queryClient } from './queryClient.ts';

const food = { _id: 'food', name: 'Food' };
const gym = { _id: 'gym', name: 'Gym' };
const LIST = ['categories'];
const list = () => queryClient.getQueryData(LIST);
const isOutOfDate = (key = LIST) => queryClient.getQueryState(key).isInvalidated;

beforeEach(() => {
  queryClient.setQueryData(LIST, [food, gym]);
});

describe('patch: a change on screen before the API has answered', () => {
  it('changes every kept answer whose key starts like this, and undo puts them back and asks again', () => {
    queryClient.setQueryData(['budgets', '2026-11'], 1);
    queryClient.setQueryData(['budgets', '2026-12'], 2);
    const undo = patch(['budgets'], (amount, [, month]) => (month === '2026-12' ? amount * 10 : amount));
    expect(queryClient.getQueryData(['budgets', '2026-12'])).toBe(20);

    undo();
    expect(queryClient.getQueryData(['budgets', '2026-12'])).toBe(2);
    expect(isOutOfDate(['budgets', '2026-12'])).toBe(true);
    // This one was not changed, so nothing is asked for it
    expect(isOutOfDate(['budgets', '2026-11'])).toBe(false);
  });

  it('leaves alone what is not there yet', () => {
    const update = vi.fn();
    patch(['goals'], update);
    expect(update).not.toHaveBeenCalled();
    expect(queryClient.getQueryData(['goals'])).toBeUndefined();
  });

  it('undo does not touch what changed once more in the meantime', () => {
    const undo = patch(LIST, () => [food]);
    queryClient.setQueryData(LIST, ['the newest answer']);
    undo();
    expect(list()).toEqual(['the newest answer']);
    expect(isOutOfDate()).toBe(true);
  });

  it('undo leaves the changes that came after it, whichever is refused first', () => {
    const add = (item) => patch(LIST, (items) => [...items, item]);
    const names = () => list().map(({ _id }) => _id);
    const undoA = add({ _id: 'a' });
    const undoB = add({ _id: 'b' });
    const undoC = add({ _id: 'c' });

    undoA();
    expect(names()).toEqual(['food', 'gym', 'b', 'c']);
    undoC();
    expect(names()).toEqual(['food', 'gym', 'b']);
    undoB();
    expect(list()).toEqual([food, gym]);
    // Once is enough
    undoB();
    expect(list()).toEqual([food, gym]);
  });

  it('undo of an earlier change leaves what the API has said about a later one', () => {
    const undo = patch(LIST, (items) => [...items, { _id: 'a' }]);
    patch(LIST, (items) => [...items, { _id: 'new-9', saving: true }]);
    keep(LIST, (items) => items.map((item) => (item._id === 'new-9' ? { _id: 'b' } : item)));
    undo();
    expect(list()).toEqual([food, gym, { _id: 'b' }]);
  });

  it('undo after the log out brings nothing back', () => {
    const undo = patch(LIST, (items) => [...items, { _id: 'a' }]);
    queryClient.clear();
    undo();
    expect(list()).toBeUndefined();
  });

  it('joined: one undo for several changes', () => {
    queryClient.setQueryData(['unread'], 3);
    const undo = joined(patch(LIST, () => []), patch(['unread'], () => 0));
    undo();
    expect(list()).toEqual([food, gym]);
    expect(queryClient.getQueryData(['unread'])).toBe(3);
  });
});

describe('changeIn and takeFrom: one thing of a list', () => {
  it('changes one thing', () => {
    changeIn(LIST, 'gym', { name: 'Sport' });
    expect(list()).toEqual([food, { _id: 'gym', name: 'Sport' }]);
  });

  it('takes one out, and puts it back in its place', () => {
    const undo = takeFrom(LIST, 'food');
    expect(list()).toEqual([gym]);
    undo();
    expect(list()).toEqual([food, gym]);
  });
});

describe('savedIn: something that is about to be saved', () => {
  const byName = (items) => [...items].sort((a, b) => a.name.localeCompare(b.name));
  const books = { _id: 'books', name: 'Books' };

  it('is in the list at once, in its place and marked; the answer then takes its place', async () => {
    const request = vi.fn().mockResolvedValue(books);
    const { show, send } = savedIn(LIST, { name: 'Books' }, request, byName);
    show();
    expect(list()).toEqual([{ _id: expect.stringMatching(/^new-/), name: 'Books', saving: true }, food, gym]);
    const [{ _id }] = list();
    expect(isNew(list()[0])).toBe(true);
    expect(request).not.toHaveBeenCalled();

    await expect(send()).resolves.toBe(books);
    expect(list()).toEqual([books, food, gym]);
    // For React it is still the same row
    expect(stableKey(books)).toBe(_id);
    expect(isOutOfDate()).toBe(true);
  });

  it('goes away again when the API refuses', async () => {
    const { show, send } = savedIn(LIST, { name: 'Books' }, () => Promise.reject(new Error('refused')), byName);
    const undo = show();
    await expect(send()).rejects.toThrow('refused');
    undo();
    expect(list()).toEqual([food, gym]);
  });

  it('an edit changes the thing where it stands', async () => {
    const { show, send } = savedIn(LIST, { _id: 'gym', name: 'Sport' }, async () => ({ _id: 'gym', name: 'Sport', icon: 'x' }));
    show();
    expect(list()).toEqual([food, { _id: 'gym', name: 'Sport', saving: true }]);
    await send();
    expect(list()).toEqual([food, { _id: 'gym', name: 'Sport', icon: 'x' }]);
    expect(stableKey({ _id: 'gym' })).toBe('gym');
  });

  it('without show, the list waits for the answer', async () => {
    const { send } = savedIn(LIST, { name: 'Books' }, async () => books);
    await send();
    expect(list()).toEqual([food, gym, books]);
  });

  it('is not there twice when the new list came before the answer', async () => {
    const { show, send } = savedIn(LIST, { name: 'Books' }, async () => {
      queryClient.setQueryData(LIST, [food, gym, books]);
      return books;
    });
    show();
    await send();
    expect(list()).toEqual([food, gym, books]);
  });
});

describe('keep and forget', () => {
  it('keep puts what the API said into the kept answers, which are asked for again when their page opens', () => {
    keep(LIST, (items) => [...items, { _id: 'new' }]);
    expect(list()).toHaveLength(3);
    expect(isOutOfDate()).toBe(true);
    keep(['goals'], () => ['never shown']);
    expect(queryClient.getQueryData(['goals'])).toBeUndefined();
  });

  it('forget leaves nothing to show', () => {
    forget(LIST);
    expect(list()).toBeUndefined();
    expect(() => forget(['nothing'])).not.toThrow();
  });
});

describe('the key of a row', () => {
  it('is its id, or the temporary one it had first', () => {
    const temporary = temporaryId();
    expect(temporaryId()).not.toBe(temporary);
    expect(stableKey({ _id: 'x1' })).toBe('x1');
    nowCalled(temporary, 'x1');
    expect(stableKey({ _id: 'x1' })).toBe(temporary);
    nowCalled('x2', 'x2');
    expect(stableKey({ _id: 'x2' })).toBe('x2');
  });
});

describe('one page of a long list', () => {
  const page = { items: [food, gym], meta: { page: 2, total: 12 } };

  it('leaves out what is gone, also from the total', () => {
    expect(pageWithout(page, (id) => id === 'gym')).toEqual({ items: [food], meta: { page: 2, total: 11 } });
    // The newest transactions of the Dashboard come without a total
    expect(pageWithout({ items: [food] }, () => true)).toEqual({ items: [], meta: undefined });
  });

  it('is the same object when nothing is gone, so nothing is drawn again', () => {
    expect(pageWithout(page, () => false)).toBe(page);
  });

  it('takeFromPages does this on every kept page', () => {
    queryClient.setQueryData(['transactions', { page: 1 }], { items: [food], meta: { total: 3 } });
    queryClient.setQueryData(['transactions', { page: 2 }], { items: [gym], meta: { total: 3 } });
    const undo = takeFromPages(['transactions'], 'food', 'gym');
    expect(queryClient.getQueryData(['transactions', { page: 1 }])).toEqual({ items: [], meta: { total: 2 } });
    expect(queryClient.getQueryData(['transactions', { page: 2 }])).toEqual({ items: [], meta: { total: 2 } });
    undo();
    expect(queryClient.getQueryData(['transactions', { page: 1 }]).items).toEqual([food]);
  });
});
