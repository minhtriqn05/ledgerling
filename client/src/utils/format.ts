import i18n from '../i18n/index.ts';
import { DEFAULT_LANGUAGE, intlLocale } from '../i18n/languages.ts';

// Number and date formatting shared by all pages. The format follows the language the user chose.
// Amounts are VND integers; dates are shown in Vietnam time.

const TIME_ZONE = 'Asia/Ho_Chi_Minh';

// The locale of the current language, e.g. 'de-DE'
export function currentLocale() {
  return intlLocale(i18n.resolvedLanguage ?? DEFAULT_LANGUAGE);
}

// Building an Intl formatter is slow, so each one is made once per language.
const formatters = new Map<string, unknown>();

function cached<Formatter>(kind: string, build: (locale: string) => Formatter) {
  const locale = currentLocale();
  const key = `${kind}|${locale}`;
  if (!formatters.has(key)) formatters.set(key, build(locale));
  return formatters.get(key) as Formatter;
}

const vndNumber = () => cached('number', (locale) => new Intl.NumberFormat(locale));
// 'en' and not 'en-GB' here: British English writes "13.6m", and the charts read better with "13.6M"
const compactNumber = (digits: number) =>
  cached(
    `compact ${digits}`,
    (locale) => new Intl.NumberFormat(locale === 'en-GB' ? 'en' : locale, { notation: 'compact', maximumFractionDigits: digits })
  );
const percentNumber = () =>
  cached('percent', (locale) => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }));
const dayMonth = () =>
  cached('dayMonth', (locale) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: TIME_ZONE }));
const fullDate = () =>
  cached(
    'fullDate',
    (locale) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: TIME_ZONE })
  );
const dayMonthYear = () =>
  cached(
    'dayMonthYear',
    (locale) => new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: TIME_ZONE })
  );

const hourMinute = () =>
  cached('hourMinute', (locale) => new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TIME_ZONE }));

// Intl writes a hyphen in front of a number below 0. A minus sign is as wide as a "+" and stands at its height, so amounts
// below each other line up, whether their sign comes from Intl or from formatSignedVnd.
const MINUS = '−';
const withMinus = (text: string) => text.replace('-', MINUS);

// 12450000 -> "12,450,000" (English), "12.450.000" (Tiếng Việt, Deutsch)
export function formatNumber(amount: number) {
  return withMinus(vndNumber().format(amount));
}

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
export const isVietnamese = () => i18n.resolvedLanguage === 'vi';

// The unit after an amount: "đ" in Vietnamese, the way prices are written in Vietnam ("2.000.000đ"), "₫" elsewhere
export function vndSymbol() {
  return isVietnamese() ? 'đ' : '₫';
}

// What stands between an amount and its unit: nothing in Vietnamese, a non-breaking space elsewhere, so the unit never
// wraps alone
export function vndGap() {
  return isVietnamese() ? '' : NO_BREAK_SPACE;
}

// 12450000 -> "12,450,000 ₫" (English), "12.450.000đ" (Tiếng Việt)
export function formatVnd(amount: number) {
  return `${formatNumber(amount)}${vndGap()}${vndSymbol()}`;
}

// Adds "+" for income and "−" for expense: "+18,500,000 ₫". An expense total can be below 0, in a month that took more
// money back from its savings than it spent: that money came back, so it gets a "+".
export function formatSignedVnd(amount: number, type: 'income' | 'expense') {
  // Nothing came in and nothing went out: "+0" would say that something did
  if (amount === 0) return formatVnd(0);
  const comesIn = (type === 'income') === amount >= 0;
  return `${comesIn ? '+' : MINUS}${formatVnd(Math.abs(amount))}`;
}

// 10, "USD" -> "10 USD": a CSV file can bring in amounts that are not in VND
export function formatForeign(amount: number, currency: string) {
  return `${formatNumber(amount)}${NO_BREAK_SPACE}${currency}`;
}

// How people in Vietnam shorten an amount. Intl has "18,3 Tr" and "450 N", which nobody writes.
const LARGEST = { size: 1e9, name: `${NO_BREAK_SPACE}tỷ` };
const VIETNAMESE_UNITS = [
  { size: 1, name: '' },
  { size: 1e3, name: 'k' },
  { size: 1e6, name: 'tr' },
  LARGEST,
];

function compactVietnamese(amount: number) {
  // One digit behind the comma, but "774k": there it says nothing any more
  const inUnits = (size: number) => {
    const units = Math.abs(amount) / size;
    return size === 1000 && units >= 100 ? Math.round(units) : Math.round(units * 10) / 10;
  };
  // Rounded first: 999,960 is "1tr" and not "1.000k"
  const { size, name } = VIETNAMESE_UNITS.find((unit) => inUnits(unit.size) < 1000) ?? LARGEST;
  return `${formatNumber(Math.sign(amount) * inUnits(size))}${name}`;
}

// One digit behind the point, but "774K" and not "773.7K": there it says nothing any more, and in a small place it has no room
function compactElsewhere(amount: number) {
  const format = compactNumber(1);
  const long = format.formatToParts(amount).some(({ type, value }) => type === 'integer' && value.length >= 3);
  return withMinus((long ? compactNumber(0) : format).format(amount));
}

// 13600000 -> "13.6M", 650000 -> "650K" (chart axes and small labels), in Vietnamese "13,6tr" and "650k"
export function formatCompact(amount: number) {
  return isVietnamese() ? compactVietnamese(amount) : compactElsewhere(amount);
}

// The same with its unit, where nothing around it says that it is money: "13.6M ₫". "13,6tr" says so itself.
export function formatCompactVnd(amount: number) {
  if (isVietnamese() && Math.abs(amount) >= 1000) return formatCompact(amount);
  return `${formatCompact(amount)}${vndGap()}${vndSymbol()}`;
}

// 86.3 -> "86.3%" (English), "86,3 %" (Deutsch)
export function formatPercent(value: number) {
  return withMinus(percentNumber().format(value / 100));
}

// 0.4 of 100 -> "<1%": something is there, so it is never "0%"
export function formatShare(part: number, whole: number) {
  const share = Math.round((part / whole) * 100);
  return share === 0 && part > 0 ? `<${formatPercent(1)}` : formatPercent(share);
}

// "2026-10-25" -> "25/10/2026"
export function formatDateDMY(date: string | Date) {
  return dayMonthYear().format(new Date(date));
}

// "2026-10-25" -> "25 Oct". Vietnamese writes dates in figures: "25/10" ("25 thg 10" is what machines write).
export function formatDayMonth(date: string | Date) {
  return isVietnamese() ? formatDateDMY(date).slice(0, 5) : dayMonth().format(new Date(date));
}

// "2026-10-25" -> "25 Oct 2026", in Vietnamese "25/10/2026"
export function formatDate(date: string | Date) {
  return isVietnamese() ? formatDateDMY(date) : fullDate().format(new Date(date));
}

// When something was: "20:15" today, "25/10, 20:15" on another day
export function formatMoment(at: number) {
  const time = hourMinute().format(at);
  return formatDateDMY(new Date(at)) === formatDateDMY(new Date()) ? time : `${formatDayMonth(new Date(at))}, ${time}`;
}
