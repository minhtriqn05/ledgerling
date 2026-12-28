import { describe, expect, it } from 'vitest';
import { makeEntry } from './entry.ts';
import { withWaiting } from './overlay.ts';

const food = { _id: 'c1', name: 'Food', color: '#1', icon: 'utensils' };
const salary = { _id: 'c2', name: 'Salary', color: '#2', icon: null };
const cash = { _id: 'w1', name: 'Cash' };
const row = (_id, more) => ({ _id, type: 'expense', category: food, wallet: cash, amount: 45000, currency: 'VND', note: '', tags: [], date: '2026-12-20T05:00:00.000Z', ...more });
const entry = (kind, fields, more) => ({ ...makeEntry('u1', { kind, ...fields }), ...more });
const add = (more, state) => entry('create', { after: row('new-1', more), body: {} }, state);
const show = (key, data, ...entries) => withWaiting(key, data, 100, entries);

const wallets = [
  { ...cash, isDefault: true, income: 1000000, expense: 200000, debtIn: 0, debtOut: 0, balance: 800000, saved: 100000, available: 700000 },
  { _id: 'w2', name: 'Bank', isDefault: false, income: 0, expense: 0, debtIn: 0, debtOut: 0, balance: 50000, saved: 0, available: 50000 },
];

describe('the wallets', () => {
  it('lose what was spent and gain what came in', () => {
    const [first, second] = show(['wallets'], wallets, add(), add({ type: 'income', category: salary, amount: 1000, wallet: { _id: 'w2' } }));
    expect(first).toMatchObject({ expense: 245000, balance: 755000, available: 655000, saved: 100000 });
    expect(second).toMatchObject({ income: 1000, balance: 51000, available: 51000 });
  });

  it('move an edited amount from one wallet to the other', () => {
    const edit = entry('update', { before: row('t1'), after: row('t1', { wallet: { _id: 'w2' }, amount: 50000 }), body: {} });
    expect(show(['wallets'], wallets, edit).map(({ balance }) => balance)).toEqual([845000, 0]);
  });

  it('do not count another currency, and take the default one when none is named', () => {
    expect(show(['wallets'], wallets, add({ currency: 'USD' }))[0].balance).toBe(800000);
    expect(show(['wallets'], wallets, add({ wallet: undefined }))[0].balance).toBe(755000);
  });
});

describe('the numbers of a month', () => {
  const summary = {
    month: '2026-12', totalIncome: 1000000, totalExpense: 200000, actualExpense: 150000, savingExpense: 50000, balance: 800000,
    expenseByCategory: [{ categoryId: 'c9', name: 'Home', total: 150000 }],
    byMonth: [{ month: '2026-11', income: 5, expense: 6, saving: 0 }, { month: '2026-12', income: 1000000, expense: 200000, saving: 50000 }],
    accounts: { balance: 850000, saved: 100000, available: 750000, payable: 0, receivable: 0 },
    hasTransactions: true,
  };

  it('grow with an expense of that month', () => {
    const shown = show(['summary', '2026-12'], summary, add());
    expect(shown).toMatchObject({ totalExpense: 245000, actualExpense: 195000, savingExpense: 50000, balance: 755000 });
    expect(shown.expenseByCategory.map(({ categoryId, total }) => [categoryId, total])).toEqual([['c9', 150000], ['c1', 45000]]);
    expect(shown.byMonth[1].expense).toBe(245000);
    expect(shown.accounts).toMatchObject({ balance: 805000, available: 705000 });
  });

  it('stay when it was in another month, but the accounts move', () => {
    const shown = show(['summary', '2026-12'], summary, add({ date: '2026-11-02T05:00:00.000Z' }));
    expect(shown.totalExpense).toBe(200000);
    expect(shown.byMonth[0].expense).toBe(45006);
    expect(shown.accounts.balance).toBe(805000);
  });

  it('count no debt as an expense', () => {
    const shown = show(['summary', '2026-12'], summary, add({ type: 'debt', debtKind: 'lend' }));
    expect(shown.totalExpense).toBe(200000);
    expect(shown.accounts.balance).toBe(805000);
  });

  it('take the day in Vietnam, not the one in UTC', () => {
    const daily = { month: '2026-12', days: [{ date: '2026-12-20', actual: 1, saving: 0 }, { date: '2026-12-21', actual: 2, saving: 0 }] };
    const late = add({ date: '2026-12-20T18:00:00.000Z' });
    expect(show(['daily', '2026-12'], daily, late).days.map(({ actual }) => actual)).toEqual([1, 45002]);
  });

  it('use up a budget by the rules of the server', () => {
    const budget = { month: '2026-12', category: food, amount: 100000, spent: 40000, remaining: 60000, percent: 40, status: 'ok' };
    expect(show(['budgets', '2026-12'], [budget], add())[0]).toMatchObject({ spent: 85000, remaining: 15000, percent: 85, status: 'warning' });
    expect(show(['budgets', '2026-12'], [budget], add({ amount: 60000 }))[0].status).toBe('warning');
    expect(show(['budgets', '2026-12'], [budget], add({ amount: 60001 }))[0].status).toBe('over');
  });
});

describe('the lists', () => {
  const list = { items: [row('t2', { date: '2026-12-24T05:00:00.000Z' }), row('t1')], meta: { total: 2, days: [{ day: '2026-12-24', net: -45000, spent: 45000 }, { day: '2026-12-20', net: -45000, spent: 45000 }] } };
  const key = ['transactions', { month: '2026-12' }];

  it('have the new one at its place, and count it', () => {
    const shown = show(key, list, add({}, { late: true }));
    expect(shown.items.map(({ _id, waiting }) => [_id, waiting])).toEqual([['t2', undefined], ['new-1', true], ['t1', undefined]]);
    expect(shown.meta).toMatchObject({ total: 3, days: [{ day: '2026-12-24', net: -45000 }, { day: '2026-12-20', net: -90000, spent: 90000 }] });
  });

  it('lose a deleted one with its money', () => {
    const shown = show(key, list, entry('delete', { before: row('t1') }, { state: 'held' }));
    expect(shown.items.map(({ _id }) => _id)).toEqual(['t2']);
    expect(shown.meta).toMatchObject({ total: 1 });
  });

  it('lock a row whose form waits for the answer, and let go of one that has to wait for long', () => {
    expect(show(key, list, add()).items[1]).toMatchObject({ saving: true });
    expect(show(key, list, add({}, { late: true })).items[1].saving).toBeUndefined();
  });

  it('show a new one once when the API has it already and only its answer was lost, also after an edit', () => {
    const arrived = { ...list, items: [list.items[0], row('t1', { clientId: '1' })] };
    const once = show(key, arrived, add({}, { late: true, tried: true }));
    expect(once.items.map(({ _id, waiting }) => [_id, waiting])).toEqual([['t2', undefined], ['new-1', true]]);
    expect(once.meta).toEqual(list.meta);

    const edit = entry('update', { before: row('new-1'), after: row('new-1', { amount: 60000 }), body: {} }, { late: true });
    const edited = show(key, arrived, add({}, { late: true, tried: true }), edit);
    expect(edited.items.map(({ _id, amount }) => [_id, amount])).toEqual([['t2', 45000], ['new-1', 60000]]);
    expect(edited.meta).toMatchObject({ total: 2, days: [{ day: '2026-12-24' }, { day: '2026-12-20', net: -60000, spent: 60000 }] });
  });

  it('do not guess the place in a search', () => {
    expect(show(['transactions', { q: 'coffee' }], list, add()).items).toHaveLength(2);
  });
});

describe('which changes count', () => {
  it('those of an answer that is older than their saving', () => {
    const sent = (sentAt) => add({}, { state: 'sent', sentAt });
    expect(show(['wallets'], wallets, sent(101))[0].balance).toBe(755000);
    expect(show(['wallets'], wallets, sent(100))).toBe(wallets);
  });

  it('not those that were refused, and nothing changes an answer that shows no transactions', () => {
    expect(show(['wallets'], wallets, add({}, { state: 'refused' }))).toBe(wallets);
    const rules = [];
    expect(show(['recurring'], rules, add())).toBe(rules);
  });
});
