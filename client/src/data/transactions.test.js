import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTransaction } from '../api/transactions.js';
import { stableKey } from './patch.js';
import { queryClient } from './queryClient.js';
import { newTransaction, savedTransaction, takeTransactions } from './transactions.js';

vi.mock('../api/transactions.js', () => ({ createTransaction: vi.fn() }));

const food = { _id: 'c1', name: 'Food', type: 'expense' };
const salary = { _id: 'c2', name: 'Salary', type: 'income' };
const cash = { _id: 'w1', name: 'Cash' };
const noon = (day) => `${day}T05:00:00.000Z`;
const row = (_id, day, more) => ({ _id, date: noon(day), type: 'expense', category: food, wallet: cash, tags: [], amount: 1000, ...more });

// A kept list, as the page with these filters asks for it. Returns a function that says which rows it has now.
const rowsOf = (filters) => queryClient.getQueryData(['transactions', filters]).items;
function open(filters, ...items) {
  queryClient.setQueryData(['transactions', filters], { items, meta: { total: items.length } });
  return () => rowsOf(filters).map(({ _id }) => (_id.startsWith('new-') ? 'NEW' : _id));
}

const lunch = { category: food, wallet: cash, amount: 45000, note: 'Lunch', tags: ['work'], date: noon('2026-12-20') };

beforeEach(() => {
  createTransaction.mockReset();
  createTransaction.mockResolvedValue({ ...row('t9', '2026-12-20'), note: 'Lunch' });
});

describe('a new transaction in the kept lists', () => {
  it('stands at once where the API will put it: the newest day first, and the last one added first on its day', () => {
    const month = open({ month: '2026-12' }, row('t3', '2026-12-24'), row('t2', '2026-12-20'), row('t1', '2026-12-02'));
    newTransaction(lunch).show();
    expect(month()).toEqual(['t3', 'NEW', 't2', 't1']);
  });

  it('goes to the end when it is the oldest one, and into an empty list', () => {
    const month = open({ month: '2026-12' }, row('t3', '2026-12-24'));
    const empty = open({ month: '2026-12', type: 'expense' });
    newTransaction(lunch).show();
    expect(month()).toEqual(['t3', 'NEW']);
    expect(empty()).toEqual(['NEW']);
  });

  it.each([
    ['another month', { month: '2026-11' }],
    ['days before it', { to: '2026-12-19' }],
    ['days after it', { from: '2026-12-21' }],
    ['income', { month: '2026-12', type: 'income' }],
    ['another category', { month: '2026-12', categoryId: 'c2' }],
    ['another account', { month: '2026-12', walletId: 'w2' }],
    ['another tag', { month: '2026-12', tag: 'home' }],
  ])('is not in a list of %s', (_what, filters) => {
    const list = open(filters);
    newTransaction(lunch).show();
    expect(list()).toEqual([]);
  });

  it.each([
    ['its day', { from: '2026-12-20', to: '2026-12-20', limit: 100 }],
    ['its category', { month: '2026-12', categoryId: 'c1' }],
    ['its account', { month: '2026-12', walletId: 'w1' }],
    ['its tag', { month: '2026-12', tag: 'work' }],
  ])('is in a list of %s', (_what, filters) => {
    const list = open(filters);
    newTransaction(lunch).show();
    expect(list()).toEqual(['NEW']);
  });

  it.each([
    ['a search', { month: '2026-12', q: 'lun' }],
    ['another order', { month: '2026-12', sort: '-amount' }],
    ['a later page', { month: '2026-12', page: 2 }],
  ])('does not guess its place in %s: only the API knows it', (_what, filters) => {
    const list = open(filters, row('t1', '2026-12-02'));
    newTransaction(lunch).show();
    expect(list()).toEqual(['t1']);
  });

  it('pushes the last one off a full list', () => {
    const recent = open({ month: '2026-12', limit: 2 }, row('t3', '2026-12-24'), row('t1', '2026-12-02'));
    newTransaction(lunch).show();
    expect(recent()).toEqual(['t3', 'NEW']);
  });

  it('sends what the API needs, and its answer takes the place of the row', async () => {
    const month = open({ month: '2026-12' }, row('t3', '2026-12-24'));
    const { show, send } = newTransaction(lunch);
    show();
    const [, shown] = rowsOf({ month: '2026-12' });
    expect(shown).toMatchObject({ type: 'expense', category: food, wallet: cash, amount: 45000, saving: true });

    await send();
    expect(createTransaction).toHaveBeenCalledWith({
      categoryId: 'c1', walletId: 'w1', amount: 45000, note: 'Lunch', tags: ['work'], date: noon('2026-12-20'),
    });
    expect(month()).toEqual(['t3', 't9']);
    expect(stableKey({ _id: 't9' })).toBe(shown._id);
  });

  it('goes away again when the API refuses', () => {
    const month = open({ month: '2026-12' }, row('t3', '2026-12-24'));
    const undo = newTransaction({ ...lunch, category: salary }).show();
    expect(month()).toEqual(['t3', 'NEW']);
    undo();
    expect(month()).toEqual(['t3']);
  });
});

describe('an edited transaction in the kept lists', () => {
  const edit = (changes) => savedTransaction({ ...row('t2', '2026-12-20'), ...changes }, async () => row('t2', '2026-12-20'));

  it('moves to the place of its new day', () => {
    const month = open({ month: '2026-12' }, row('t3', '2026-12-24'), row('t2', '2026-12-20'), row('t1', '2026-12-02'));
    edit({ date: noon('2026-12-01') }).show();
    expect(month()).toEqual(['t3', 't1', 't2']);
  });

  it('leaves a list it does not belong to any more, and comes into the one it does', () => {
    const food12 = open({ month: '2026-12', categoryId: 'c1' }, row('t2', '2026-12-20'));
    const salary12 = open({ month: '2026-12', categoryId: 'c2' });
    edit({ category: salary, type: 'income' }).show();
    expect(food12()).toEqual([]);
    expect(salary12()).toEqual(['t2']);
  });

  it('changes where it stands in a list whose order only the API knows', () => {
    const search = open({ month: '2026-12', q: 'lun' }, row('t2', '2026-12-20'), row('t1', '2026-12-02'));
    edit({ date: noon('2026-12-01') }).show();
    expect(search()).toEqual(['t2', 't1']);
  });
});

describe('takeTransactions', () => {
  it('takes several out of every list, for the bulk delete', () => {
    const month = open({ month: '2026-12' }, row('t3', '2026-12-24'), row('t2', '2026-12-20'), row('t1', '2026-12-02'));
    takeTransactions(['t1', 't3']);
    expect(month()).toEqual(['t2']);
  });
});
