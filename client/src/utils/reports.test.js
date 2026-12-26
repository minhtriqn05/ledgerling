import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n/index.js';
import {
  buildCalendar,
  daySpending,
  dayTransactionsPath,
  describeChange,
  formatLongDay,
  intensityLevel,
  isAhead,
  weekdayLabels,
} from './reports.js';

// formatVnd puts a non-breaking space (U+00A0) before ₫
const NBSP = ' ';

describe('describeChange', () => {
  it('says "New" when there is nothing to compare with (null), and in words what that means', () => {
    for (const kind of ['income', 'expense', 'balance', 'saving']) {
      expect(describeChange(null, kind)).toEqual({
        direction: 'none',
        tone: 'neutral',
        label: 'New',
        description: 'Nothing in the same period last month',
      });
    }
  });

  it('more income is good (green), less is bad (red)', () => {
    expect(describeChange(19.4, 'income')).toMatchObject({ direction: 'up', tone: 'good', label: '19.4%' });
    expect(describeChange(-5, 'income')).toMatchObject({ direction: 'down', tone: 'bad', label: '5%' });
  });

  it('more expense is bad (red), less is good (green)', () => {
    expect(describeChange(13.6, 'expense')).toMatchObject({ direction: 'up', tone: 'bad' });
    expect(describeChange(-20, 'expense')).toMatchObject({ direction: 'down', tone: 'good' });
  });

  it('a higher balance is good, and its change is an amount: a percent of a number that can go below zero says nothing', () => {
    expect(describeChange(250000, 'balance')).toMatchObject({ direction: 'up', tone: 'good', label: `250,000${NBSP}₫` });
    expect(describeChange(-2076400, 'balance')).toMatchObject({ direction: 'down', tone: 'bad', label: `2,076,400${NBSP}₫` });
  });

  it('money set aside is neither good nor bad news', () => {
    expect(describeChange(-10, 'saving')).toMatchObject({ direction: 'down', tone: 'neutral', label: '10%' });
    expect(describeChange(10, 'saving')).toMatchObject({ direction: 'up', tone: 'neutral' });
  });

  it('0% is neutral and flat', () => {
    expect(describeChange(0, 'expense')).toMatchObject({ direction: 'flat', tone: 'neutral', label: '0%' });
  });

  it('writes the direction in words for screen readers', () => {
    expect(describeChange(13.6, 'expense').description).toBe('Up 13.6% from the same period last month');
    expect(describeChange(-8, 'income').description).toBe('Down 8% from the same period last month');
    expect(describeChange(0, 'income').description).toBe('No change from the same period last month');
  });
});

describe('intensityLevel', () => {
  const level = (amounts) => amounts.map((amount) => intensityLevel(amount, amounts));

  it('is 0 for a day without spending', () => {
    expect(intensityLevel(0, [1000])).toBe(0);
    expect(intensityLevel(0, [])).toBe(0);
  });

  it('goes from 1 for the quarter of the days with the least spending to 4 for the quarter with the most', () => {
    expect(level([10, 20, 30, 40, 50, 60, 70, 80])).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it('keeps the other days apart when one day cost more than all of them together', () => {
    expect(level([30000, 45000, 120000, 5000000])).toEqual([1, 2, 3, 4]);
  });

  it('gives days with the same spending the same shade', () => {
    expect(level([50000, 50000, 90000, 90000])).toEqual([2, 2, 4, 4]);
    expect(level([50000])).toEqual([4]);
  });
});

// All the days of a month with 0 spending, except the ones given
function days(month, count, spent = {}) {
  return Array.from({ length: count }, (_, i) => {
    const date = `${month}-${String(i + 1).padStart(2, '0')}`;
    return { date, total: spent[date] ?? 0 };
  });
}

describe('daySpending', () => {
  it('counts money set aside, but not money taken back from savings', () => {
    expect(daySpending({ total: 700000, saving: 500000 })).toBe(700000);
    expect(daySpending({ total: -1800000, saving: -2000000 })).toBe(200000);
    expect(daySpending({ total: -2000000, saving: -2000000 })).toBe(0);
    // An API that is still older than the app
    expect(daySpending({ total: 45000 })).toBe(45000);
  });
});

describe('buildCalendar', () => {
  it('starts the weeks on Monday: 1 October 2026 is a Thursday, so 3 empty cells come first', () => {
    const cells = buildCalendar('2026-10', days('2026-10', 31));

    expect(cells.slice(0, 3)).toEqual([null, null, null]);
    expect(cells[3]).toMatchObject({ date: '2026-10-01', day: 1 });
  });

  it('pads the last week with empty cells (31 days + 3 before = 34, padded to 35)', () => {
    const cells = buildCalendar('2026-10', days('2026-10', 31));

    expect(cells).toHaveLength(35);
    expect(cells.at(-1)).toBeNull();
    expect(cells.filter(Boolean)).toHaveLength(31);
  });

  it('has no empty cell when the 1st is a Monday and the month has 28 days (February 2027)', () => {
    const cells = buildCalendar('2027-02', days('2027-02', 28));

    expect(cells).toHaveLength(28);
    expect(cells.every(Boolean)).toBe(true);
    expect(cells[0].date).toBe('2027-02-01');
  });

  it('puts a month that starts on a Sunday after 6 empty cells (March 2026)', () => {
    const cells = buildCalendar('2026-03', days('2026-03', 31));

    expect(cells.slice(0, 6).every((c) => c === null)).toBe(true);
    expect(cells[6].date).toBe('2026-03-01');
    expect(cells).toHaveLength(42);
  });

  it('shades the days by their place among the days with spending', () => {
    const cells = buildCalendar(
      '2026-10',
      days('2026-10', 31, { '2026-10-03': 120000, '2026-10-10': 1000000, '2026-10-31': 50000 })
    );
    const byDate = Object.fromEntries(cells.filter(Boolean).map((c) => [c.date, c]));

    expect(byDate['2026-10-10']).toMatchObject({ total: 1000000, level: 4 });
    expect(byDate['2026-10-03']).toMatchObject({ total: 120000, level: 3 });
    expect(byDate['2026-10-31']).toMatchObject({ total: 50000, level: 2 });
    expect(byDate['2026-10-02'].level).toBe(0);
  });

  it('shows what was spent on a day that also took savings back', () => {
    const month = days('2026-10', 31, { '2026-10-03': -1800000, '2026-10-10': 400000 });
    month[2].saving = -2000000;
    month[9].saving = 300000;
    const cells = buildCalendar('2026-10', month);
    const byDate = Object.fromEntries(cells.filter(Boolean).map((c) => [c.date, c]));

    expect(byDate['2026-10-03']).toMatchObject({ total: 200000, level: 2 });
    expect(byDate['2026-10-10']).toMatchObject({ total: 400000, level: 4 });
  });

  it('works for a month without any spending', () => {
    const cells = buildCalendar('2026-10', days('2026-10', 31));

    expect(cells.filter(Boolean).every((c) => c.level === 0)).toBe(true);
  });
});

describe('buildCalendar when the week starts on Sunday', () => {
  it('puts the 1st of a Thursday month (October 2026) after 4 empty cells', () => {
    const cells = buildCalendar('2026-10', days('2026-10', 31), 'sunday');

    expect(cells.slice(0, 4)).toEqual([null, null, null, null]);
    expect(cells[4]).toMatchObject({ date: '2026-10-01', day: 1 });
    expect(cells).toHaveLength(35);
  });

  it('has no empty cell when the 1st is a Sunday (March 2026) and the month fits 5 weeks', () => {
    const cells = buildCalendar('2026-03', days('2026-03', 31), 'sunday');

    expect(cells[0]).toMatchObject({ date: '2026-03-01' });
    expect(cells).toHaveLength(35);
  });

  it('puts a month that starts on a Saturday after 6 empty cells (August 2026)', () => {
    const cells = buildCalendar('2026-08', days('2026-08', 31), 'sunday');

    expect(cells.slice(0, 6).every((c) => c === null)).toBe(true);
    expect(cells[6].date).toBe('2026-08-01');
  });

  it('still starts on Monday when nothing is said, or for any other value', () => {
    const monday = buildCalendar('2026-10', days('2026-10', 31), 'monday');
    expect(monday[3].date).toBe('2026-10-01');
    expect(buildCalendar('2026-10', days('2026-10', 31))).toEqual(monday);
    expect(buildCalendar('2026-10', days('2026-10', 31), 'friday')).toEqual(monday);
  });
});

describe('weekdayLabels', () => {
  it('starts on Monday by default and on Sunday when asked', () => {
    expect(weekdayLabels()).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(weekdayLabels('sunday')).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
  });
});

describe('dayTransactionsPath', () => {
  it('filters the Transactions page to exactly one day', () => {
    expect(dayTransactionsPath('2026-10-10')).toBe('/transactions?from=2026-10-10&to=2026-10-10');
  });
});

describe('formatLongDay', () => {
  afterEach(() => i18n.changeLanguage('en'));

  it('writes the day in full', async () => {
    expect(formatLongDay('2026-10-09')).toBe('9 October 2026');
    await i18n.changeLanguage('vi');
    expect(formatLongDay('2026-10-09')).toBe('9 tháng 10 năm 2026');
  });
});

describe('isAhead', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-29T05:00:00.000Z') }));
  afterEach(() => vi.useRealTimers());

  it('is a day to come, unless a transaction is dated on it already', () => {
    expect(isAhead('2026-10-30', 0)).toBe(true);
    expect(isAhead('2026-10-30', 50000)).toBe(false);
    expect(isAhead('2026-10-29', 0)).toBe(false);
    expect(isAhead('2026-10-01', 0)).toBe(false);
  });
});
