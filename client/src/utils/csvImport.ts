import Papa from 'papaparse';
import type { Category } from '../api/types.ts';
import i18n from '../i18n/index.ts';
import { isWholeAmount } from './validators.ts';
import { MAX_TAGS, isTag } from './tags.ts';
import { isAppDay } from './vnDate.ts';

// Reads the CSV file of "Import CSV" and checks its rows before they are sent (POST /transactions/import).
// The columns are the ones of the export: Date, Type, Category, Amount, Currency, Note, Tags.
// The server checks every row again; the checks here only exist to mark the bad rows in the preview.

export const MAX_IMPORT_ROWS = 500;

const REQUIRED_COLUMNS = ['type', 'category', 'amount'];
const TYPES = ['income', 'expense'];
const CURRENCY_REGEX = /^[A-Za-z]{3}$/;
// The date of the export ("2026-10-27 12:30") or just a day
const EXPORT_DATE_REGEX = /^(\d{4}-\d{2}-\d{2})(?: (\d{2}):(\d{2})(?::(\d{2}))?)?$/;
const ISO_START_REGEX = /^(\d{4}-\d{2}-\d{2})/;

// The export puts a ' in front of a cell that starts with = + - @ (so a spreadsheet does not run it as a formula).
// Taking it off again gives back the text that was saved: "'=SUM(A1)" -> "=SUM(A1)".
export function undoFormulaGuard(text: string) {
  return /^'[=+\-@\t\r]/.test(text) ? text.slice(1) : text;
}

// "work; Trip, team-lunch" -> ["work", "trip", "team-lunch"]. A leading # is allowed ("#work").
export function parseTags(text: string) {
  const tags = text
    .split(/[;,\s]+/)
    .map((tag) => tag.replace(/^#/, '').trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(tags)];
}

// 35.000 or 1,500,000: the marks group the thousands, as in the app itself. VND has no decimals, so nothing else is meant.
const GROUPED_REGEX = /^[1-9]\d{0,2}([.,])\d{3}(\1\d{3})*$/;

// Text -> number when it is a number, otherwise the text itself (the row is then marked as an error)
function parseAmount(text: string) {
  const number = Number(GROUPED_REGEX.test(text) ? text.replace(/[.,]/g, '') : text);
  return text !== '' && Number.isFinite(number) ? number : text;
}

// Turns the text of a CSV file into rows ready to send: { date, type, category, amount, currency, note, tags }.
// Returns { rows } or { error } when the file cannot be used.
export interface ImportRow {
  date: string;
  type: string;
  category: string;
  amount: number | string;
  currency: string;
  note: string;
  tags: string[];
}
export function parseCsvText(text: string): { rows: ImportRow[]; error?: undefined } | { rows?: undefined; error: string } {
  // Excel writes a BOM in front of the first column name
  const result = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, ''), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (name) => name.trim().toLowerCase(),
  });

  const columns = result.meta.fields ?? [];
  const missing = REQUIRED_COLUMNS.filter((name) => !columns.includes(name));
  if (missing.length > 0) {
    const names = missing.map((name) => name.charAt(0).toUpperCase() + name.slice(1));
    return { error: i18n.t('import.noColumn', { names: names.join(', ') }) };
  }
  if (result.data.length === 0) return { error: i18n.t('import.noRows') };
  if (result.data.length > MAX_IMPORT_ROWS) {
    return { error: i18n.t('import.tooManyRows', { count: result.data.length, max: MAX_IMPORT_ROWS }) };
  }

  const cell = (record: Record<string, string>, name: string) => (record[name] ?? '').trim();
  const rows = result.data.map((record) => ({
    date: cell(record, 'date'),
    type: cell(record, 'type').toLowerCase(),
    category: undoFormulaGuard(cell(record, 'category')),
    amount: parseAmount(cell(record, 'amount')),
    currency: cell(record, 'currency'),
    note: undoFormulaGuard(cell(record, 'note')),
    tags: parseTags(cell(record, 'tags')),
  }));
  return { rows };
}

function isValidDate(text: string) {
  if (text === '') return true; // empty = now
  const match = EXPORT_DATE_REGEX.exec(text);
  if (match) {
    const [, day, hour = '00', minute = '00', second = '00'] = match;
    return isAppDay(day) && Number(hour) <= 23 && Number(minute) <= 59 && Number(second) <= 59;
  }
  // The day part of an ISO date must exist too: Date.parse would turn 30 February into 2 March
  return isAppDay(ISO_START_REGEX.exec(text)?.[1]) && !Number.isNaN(Date.parse(text));
}

// The first problem of a row as the same message the server gives (by its code), or '' when the row is fine.
// categories: the user's categories ({ name, type }), because a row can only use a category that already exists.
export function validateImportRow(row: ImportRow, categories: Pick<Category, 'name' | 'type'>[]) {
  if (!TYPES.includes(row.type)) return i18n.t('errors.IMPORT_TYPE_INVALID');
  if (!row.category) return i18n.t('errors.CATEGORY_REQUIRED');
  if (!isWholeAmount(row.amount)) return i18n.t('errors.AMOUNT_INVALID');
  if (!isValidDate(row.date)) return i18n.t('errors.DATE_INVALID');
  if (row.currency && !CURRENCY_REGEX.test(row.currency)) return i18n.t('errors.CURRENCY_INVALID');
  if (row.note.length > 200) return i18n.t('errors.NOTE_TOO_LONG');
  if (row.tags.length > MAX_TAGS) return i18n.t('errors.TOO_MANY_TAGS');
  if (row.tags.some((tag) => !isTag(tag))) return i18n.t('errors.TAG_INVALID');

  const name = row.category.toLowerCase();
  const exists = categories.some((c) => c.type === row.type && c.name.toLowerCase() === name);
  if (!exists) return i18n.t('errors.IMPORT_CATEGORY_NOT_FOUND', { name: row.category, type: row.type });
  return '';
}
