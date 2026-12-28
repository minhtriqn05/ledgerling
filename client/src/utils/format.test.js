import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '../i18n/index.ts';
import { LANGUAGES } from '../i18n/languages.ts';
import {
  formatCompact,
  formatCompactVnd,
  formatDate,
  formatDateDMY,
  formatDayMonth,
  formatNumber,
  formatPercent,
  formatShare,
  formatSignedVnd,
  formatVnd,
  vndGap,
  vndSymbol,
} from './format.ts';

// formatVnd puts a non-breaking space (U+00A0) before ₫
const NBSP = ' ';

describe('money', () => {
  it('formats numbers with commas between thousands in English', () => {
    expect(formatNumber(12450000)).toBe('12,450,000');
    expect(formatNumber(0)).toBe('0');
    expect(formatNumber(999)).toBe('999');
  });

  it('adds the ₫ unit after a non-breaking space', () => {
    expect(formatVnd(12450000)).toBe(`12,450,000${NBSP}₫`);
  });

  it('adds + for income and − for expense', () => {
    expect(formatSignedVnd(18500000, 'income')).toBe(`+18,500,000${NBSP}₫`);
    expect(formatSignedVnd(185000, 'expense')).toBe(`−185,000${NBSP}₫`);
    // Nothing is neither an income nor an expense
    expect(formatSignedVnd(0, 'income')).toBe(`0${NBSP}₫`);
    expect(formatSignedVnd(0, 'expense')).toBe(`0${NBSP}₫`);
  });

  it('writes one sign for an amount below 0: the expenses of a month that took more out of its savings than it spent', () => {
    expect(formatSignedVnd(-1800000, 'expense')).toBe(`+1,800,000${NBSP}₫`);
    expect(formatSignedVnd(-1800000, 'income')).toBe(`−1,800,000${NBSP}₫`);
  });

  it('shortens big numbers for chart labels', () => {
    expect(formatCompact(13600000)).toBe('13.6M');
    expect(formatCompact(650000)).toBe('650K');
    expect(formatCompact(773700)).toBe('774K');
    expect(formatCompact(-1234500000)).toBe('−1.2B');
    expect(formatCompact(0)).toBe('0');
  });

  it('has the unit too where nothing around the number says that it is money', () => {
    expect(formatCompactVnd(13600000)).toBe(`13.6M${NBSP}₫`);
    expect(formatCompactVnd(0)).toBe(`0${NBSP}₫`);
  });

  it('writes the share of a whole in full percent, and never 0% for something that is there', () => {
    expect(formatShare(1, 3)).toBe('33%');
    expect(formatShare(59000, 18304400)).toBe('<1%');
    expect(formatShare(0, 18304400)).toBe('0%');
  });
});

describe('dates (shown in Vietnam time)', () => {
  it('formats a day in three styles', () => {
    expect(formatDayMonth('2026-10-25T05:00:00Z')).toBe('25 Oct');
    expect(formatDate('2026-10-25T05:00:00Z')).toBe('25 Oct 2026');
    expect(formatDateDMY('2026-10-25T05:00:00Z')).toBe('25/10/2026');
  });

  it('uses the Vietnam day, not the UTC day', () => {
    // 20:00 UTC on 27 Oct is 03:00 on 28 Oct in Vietnam
    expect(formatDateDMY('2026-10-27T20:00:00Z')).toBe('28/10/2026');
    // 16:30 UTC on 31 Oct is 23:30 on 31 Oct in Vietnam
    expect(formatDate('2026-10-31T16:30:00Z')).toBe('31 Oct 2026');
  });
});

describe('the format follows the language, the unit stays VND', () => {
  afterEach(() => i18n.changeLanguage('en'));

  it('Tiếng Việt writes 2.000.000đ, Deutsch uses dots and the ₫ sign', async () => {
    await i18n.changeLanguage('vi');
    expect(formatVnd(2000000)).toBe('2.000.000đ');
    expect(formatSignedVnd(185000, 'expense')).toBe('−185.000đ');
    expect([vndSymbol(), vndGap()]).toEqual(['đ', '']);
    await i18n.changeLanguage('de');
    expect(formatVnd(12450000)).toBe(`12.450.000${NBSP}₫`);
    expect([vndSymbol(), vndGap()]).toEqual(['₫', NBSP]);
  });

  it('dates use the words and the order of the language', async () => {
    await i18n.changeLanguage('de');
    expect(formatDateDMY('2026-10-25T05:00:00Z')).toBe('25.10.2026');
    await i18n.changeLanguage('ja');
    expect(formatDate('2026-10-25T05:00:00Z')).toBe('2026年10月25日');
    // Intl would write 25 thg 10
    await i18n.changeLanguage('vi');
    expect(formatDayMonth('2026-10-05T05:00:00Z')).toBe('05/10');
    expect(formatDate('2026-10-05T05:00:00Z')).toBe('05/10/2026');
  });

  it('percentages use the decimal sign and spacing of the language', async () => {
    expect(formatPercent(86.3)).toBe('86.3%');
    await i18n.changeLanguage('de');
    expect(formatPercent(86.3)).toBe(`86,3${NBSP}%`);
  });

  it('dates stay in Vietnam time in every language', async () => {
    await i18n.changeLanguage('de');
    expect(formatDateDMY('2026-10-27T20:00:00Z')).toBe('28.10.2026');
  });
});

describe('amounts in Vietnamese, the way prices are written in Vietnam', () => {
  beforeEach(() => i18n.changeLanguage('vi'));
  afterEach(() => i18n.changeLanguage('en'));

  it.each([
    [0, '0đ'],
    [45000, '45.000đ'],
    [2000000, '2.000.000đ'],
    // What a wallet has available goes below 0 when money that was set aside is spent
    [-500000, '−500.000đ'],
  ])('writes %i with dots and the letter đ right after the number', (amount, text) => {
    expect(formatVnd(amount)).toBe(text);
  });

  it('writes a signed amount the same way', () => {
    expect(formatSignedVnd(18500000, 'income')).toBe('+18.500.000đ');
    expect(formatSignedVnd(185000, 'expense')).toBe('−185.000đ');
  });

  it.each([
    [0, '0'],
    [950, '950'],
    [650000, '650k'],
    [13600000, '13,6tr'],
    [13650, '13,7k'],
    [-706700, '−707k'],
    [1234000000, `1,2${NBSP}tỷ`],
    [45000000000000, `45.000${NBSP}tỷ`],
    // Rounded before the unit is chosen: never 1.000k
    [999960, '1tr'],
    [999960000, `1${NBSP}tỷ`],
  ])('shortens %i the way people write it', (amount, text) => {
    expect(formatCompact(amount)).toBe(text);
  });

  it('has the letter đ only after a number that is written out: 13,6tr says itself that it is money', () => {
    expect(formatCompactVnd(13600000)).toBe('13,6tr');
    expect(formatCompactVnd(950)).toBe('950đ');
    expect(formatCompactVnd(0)).toBe('0đ');
  });
});

describe('the unit of an amount in every language', () => {
  // French has a narrow non-breaking space (U+202F) between thousands
  const NARROW = String.fromCharCode(0x202f);

  afterEach(() => i18n.changeLanguage('en'));

  it.each(LANGUAGES.map(({ name, code }) => [name, code === 'vi' ? 'đ' : '₫', code]))('%s has the unit %s', async (_name, unit, code) => {
    await i18n.changeLanguage(code);
    expect(vndSymbol()).toBe(unit);
  });

  it.each([
    ['en', '2,000,000'],
    ['fr', `2${NARROW}000${NARROW}000`],
    ['de', '2.000.000'],
    ['es', '2.000.000'],
    ['zh-CN', '2,000,000'],
    ['ja', '2,000,000'],
    ['ko', '2,000,000'],
  ])('%s keeps its number and the ₫ sign after a non-breaking space', async (code, number) => {
    await i18n.changeLanguage(code);
    expect(formatVnd(2000000)).toBe(`${number}${NBSP}₫`);
    expect(formatSignedVnd(2000000, 'income')).toBe(`+${number}${NBSP}₫`);
    expect(formatSignedVnd(2000000, 'expense')).toBe(`−${number}${NBSP}₫`);
  });

  it('follows the language each time it changes, back to the first one too', async () => {
    await i18n.changeLanguage('vi');
    expect(formatVnd(2000000)).toBe('2.000.000đ');
    await i18n.changeLanguage('en');
    expect(formatVnd(2000000)).toBe(`2,000,000${NBSP}₫`);
  });
});
