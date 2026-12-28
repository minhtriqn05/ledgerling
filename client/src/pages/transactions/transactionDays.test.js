import { describe, expect, it } from 'vitest';
import { groupByDay } from './transactionDays.ts';

const row = (_id, date) => ({ _id, date });
const rows = [row('a', '2026-10-01T17:30:00.000Z'), row('b', '2026-10-01T16:30:00.000Z'), row('c', '2026-10-01T01:00:00.000Z')];

describe('groupByDay', () => {
  it('puts each row under its day in Vietnam and keeps their order', () => {
    expect(groupByDay(rows, '-date').map(({ day, rows: list }) => [day, list.map(({ _id }) => _id)])).toEqual([
      ['2026-10-02', ['a']],
      ['2026-10-01', ['b', 'c']],
    ]);
    expect(groupByDay([...rows].reverse(), 'date').map(({ day }) => day)).toEqual(['2026-10-01', '2026-10-02']);
  });

  it('takes the sum of a day from the API, and has none until it is there', () => {
    const groups = groupByDay(rows, '-date', [{ day: '2026-10-01', spent: 5000 }]);
    expect(groups.map(({ spent }) => spent)).toEqual([undefined, 5000]);
  });

  it('is one group without a day when the amount decides the order', () => {
    expect(groupByDay(rows, '-amount')).toEqual([{ day: null, rows }]);
  });
});
