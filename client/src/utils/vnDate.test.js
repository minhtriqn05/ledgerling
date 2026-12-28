import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n/index.ts';
import {
  currentMonth,
  formatMonth,
  formatMonthName,
  formatMonthShort,
  formatMonthTitle,
  fromDateInput,
  isAppDay,
  isAppMonth,
  partOfDay,
  shiftMonth,
  toDateInput,
  vietnamHour,
  todayInput,
} from './vnDate.ts';

afterEach(() => {
  vi.useRealTimers();
});

describe('today and this month in Vietnam', () => {
  it('is already the next day in Vietnam at 17:00 UTC', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-31T17:00:00Z')); // 00:00 on 1 Nov in Vietnam
    expect(todayInput()).toBe('2026-11-01');
    expect(currentMonth()).toBe('2026-11');
  });

  it('is still the same day in Vietnam at 16:59 UTC', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-31T16:59:00Z')); // 23:59 on 31 Oct in Vietnam
    expect(todayInput()).toBe('2026-10-31');
    expect(currentMonth()).toBe('2026-10');
  });
});

describe('vietnamHour', () => {
  it('is the hour in Vietnam, whatever the clock of the device says', () => {
    expect(vietnamHour(new Date('2026-10-27T01:30:00.000Z'))).toBe(8);
    expect(vietnamHour(new Date('2026-10-27T20:00:00.000Z'))).toBe(3); // already the next day there
    expect(vietnamHour(new Date('2026-10-27T16:59:00.000Z'))).toBe(23);
    expect(vietnamHour(new Date('2026-10-27T17:00:00.000Z'))).toBe(0);
  });
});

describe('partOfDay', () => {
  it.each([
    ['17:00', 'night'], // midnight in Vietnam
    ['21:59', 'night'],
    ['22:00', 'morning'],
    ['03:59', 'morning'],
    ['04:00', 'noon'],
    ['06:59', 'noon'],
    ['07:00', 'afternoon'],
    ['10:59', 'afternoon'],
    ['11:00', 'evening'],
    ['16:59', 'evening'],
  ])('at %s UTC it is %s in Vietnam', (time, part) => {
    expect(partOfDay(new Date(`2026-10-27T${time}:00.000Z`))).toBe(part);
  });
});

describe('shiftMonth', () => {
  it('moves across years both ways', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-03', -5)).toBe('2025-10');
    expect(shiftMonth('2026-10', 0)).toBe('2026-10');
  });
});

describe('month labels', () => {
  it('formats a month long and short', () => {
    expect(formatMonth('2026-10')).toBe('October 2026');
    expect(formatMonthShort('2026-01')).toBe('Jan');
  });

  it('starts with a capital letter where it stands alone, and is written as in a sentence elsewhere', async () => {
    await i18n.changeLanguage('vi');
    expect(formatMonth('2026-10')).toBe('tháng 10 năm 2026');
    expect(formatMonthTitle('2026-10')).toBe('Tháng 10 năm 2026');
    expect(formatMonthName('2026-10')).toBe('Tháng 10');
    // Intl would write thg 1
    expect(formatMonthShort('2026-01')).toBe('T1');
    await i18n.changeLanguage('fr');
    expect(formatMonthTitle('2026-10')).toBe('Octobre 2026');
    await i18n.changeLanguage('en');
  });
});

describe('date inputs', () => {
  it('turns an API date into the Vietnam day for <input type="date">', () => {
    expect(toDateInput('2026-10-27T20:00:00.000Z')).toBe('2026-10-28');
    expect(toDateInput('2026-10-27T05:00:00.000Z')).toBe('2026-10-27');
  });

  it('sends noon Vietnam time so the day can never shift', () => {
    expect(fromDateInput('2026-10-28')).toBe('2026-10-28T12:00:00+07:00');
    // Round trip: the same day comes back
    expect(toDateInput(fromDateInput('2026-10-28'))).toBe('2026-10-28');
  });
});

describe('isAppDay', () => {
  it('accepts a real day from 1970 to 2100, the leap day of a leap year included', () => {
    expect(isAppDay('2026-10-31')).toBe(true);
    expect(isAppDay('2028-02-29')).toBe(true);
    expect(isAppDay('1970-01-01')).toBe(true);
    expect(isAppDay('2100-12-31')).toBe(true);
  });

  it('refuses days that do not exist, years the API refuses and other shapes', () => {
    for (const text of ['2026-02-30', '2025-02-29', '2026-04-31', '1969-12-31', '2101-01-01', '2026-1-5', '', null, undefined]) {
      expect(isAppDay(text)).toBe(false);
    }
  });
});

describe('isAppMonth', () => {
  it('accepts the months of those years, and nothing else', () => {
    for (const text of ['2026-10', '1970-01', '2100-12']) expect(isAppMonth(text)).toBe(true);
    for (const text of ['2026-13', '2026-00', '1969-12', '2026-1', '2026-10-05', 'banana', '', null]) expect(isAppMonth(text)).toBe(false);
  });
});
