import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { changesToShow, isFiltered, readFilters, toApiFilters, withChanges } from './transactionFilters.js';

const ID = '652f1c2e8b1a4c0012345678';
const read = (query) => readFilters(new URLSearchParams(query));
const change = (query, changes) => withChanges(new URLSearchParams(query), changes).toString();

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-10-29T05:00:00.000Z'), toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the filters of the Transactions page', () => {
  it('start with this month, everything, the newest first', () => {
    expect(read('')).toEqual({
      month: '2026-10',
      categoryId: 'all',
      walletId: 'all',
      tag: '',
      q: '',
      sort: '-date',
      from: '',
      to: '',
      hasRange: false,
      page: 1,
    });
    expect(isFiltered(read(''))).toBe(false);
  });

  it('come from the address', () => {
    expect(read(`month=2026-02&category=${ID}&wallet=${ID}&tag=Work&q=+coffee+&sort=amount&page=3`)).toMatchObject({
      month: '2026-02',
      categoryId: ID,
      walletId: ID,
      tag: 'work',
      q: 'coffee',
      sort: 'amount',
      page: 3,
    });
  });

  it('fall back to their default when somebody typed nonsense into the address', () => {
    expect(read('month=2026-13&category=x&wallet=1&tag=a b&sort=name&from=2026-02-30&page=-1')).toEqual(read(''));
    // A range that ends before it starts
    expect(read('from=2026-10-10&to=2026-10-01')).toMatchObject({ from: '', to: '', hasRange: false });
  });

  it('are sent to the API with a range of days in the place of the month', () => {
    expect(toApiFilters(read(''))).toEqual({ month: '2026-10', sort: '-date' });
    expect(toApiFilters(read(`from=2026-10-01&wallet=${ID}&tag=work`))).toEqual({ from: '2026-10-01', walletId: ID, tag: 'work', sort: '-date' });
  });

  it('go back to page 1 with every change but the one of the page, and leave no default in the address', () => {
    expect(change('page=3&q=tea', { tag: 'work' })).toBe('q=tea&tag=work');
    expect(change('q=tea', { page: 2 })).toBe('q=tea&page=2');
    expect(change('q=tea&page=2&sort=amount', { q: '', sort: '-date', page: 1 })).toBe('');
  });

  it('let go of what would hide a transaction that was just saved', () => {
    const saved = { date: '2026-09-05T05:00:00.000Z', category: { _id: 'food' }, wallet: { _id: ID }, tags: ['work'] };
    expect(changesToShow(saved, { categoryId: ID, walletId: ID, tag: 'home' })).toEqual({
      month: '2026-09',
      from: '',
      to: '',
      q: '',
      category: '',
      wallet: ID,
      tag: '',
    });
  });
});
