import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  changesToShow,
  countFilters,
  isFiltered,
  isNarrowed,
  questionOf,
  readFilters,
  toApiFilters,
  withChanges,
} from './transactionFilters.ts';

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

  it.each([
    // [the address, how many fields of the bar are set, something to clear, fewer transactions than the month has]
    ['', 0, false, false],
    ['month=2026-02&page=2', 0, false, false],
    [`category=${ID}`, 1, true, true],
    [`category=${ID}&wallet=${ID}`, 2, true, true],
    ['sort=amount', 1, true, false],
    ['from=2026-10-01&to=2026-10-05', 1, true, true],
    // The search box has a button of its own that empties it
    ['q=coffee', 0, false, true],
    ['tag=work', 0, true, true],
  ])('know what is set: %s', (query, count, filtered, narrowed) => {
    expect(countFilters(read(query))).toBe(count);
    expect(isFiltered(read(query))).toBe(filtered);
    expect(isNarrowed(read(query))).toBe(narrowed);
  });

  it('are sent to the API with a range of days in the place of the month', () => {
    expect(toApiFilters(read(''))).toEqual({ month: '2026-10', sort: '-date' });
    expect(toApiFilters(read(`from=2026-10-01&wallet=${ID}&tag=work`))).toEqual({ from: '2026-10-01', walletId: ID, tag: 'work', sort: '-date' });
  });

  it('ask for one page of the list with the sums of its days, and the totals of the month, which a range of days does not have', () => {
    expect(questionOf(read('')).key).toEqual(['transactions', { month: '2026-10', sort: '-date', page: 1, totals: true, days: true }]);
    expect(questionOf(read('page=3')).key[1]).toMatchObject({ page: 3, totals: true });
    expect(questionOf(read('from=2026-10-01')).key).toEqual(['transactions', { from: '2026-10-01', sort: '-date', page: 1, days: true }]);
    // Nobody comes back to a search, so its answer is not kept
    expect(questionOf(read('')).passing).toBe(false);
    expect(questionOf(read('q=tea')).passing).toBe(true);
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
