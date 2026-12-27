// Reads a line typed in "Quick add" like "coffee 35k #work" or "salary 15tr yesterday".
// Nothing here talks to the server: it is plain text in, a plain object out (see quickAdd.test.ts).
import type { Category } from '../api/types.ts';
import { addDays } from './datePicker.ts';
import { CATEGORY_WORDS, DAY_WORDS, type CategoryWords } from './quickAddWords.ts';
import { MAX_TAGS, isTag } from './tags.ts';
import { MAX_AMOUNT } from './validators.ts';
import { isAppDay, todayInput } from './vnDate.ts';

// ----- Amount -----
// 35k, 1.2tr, 1,2tr, 2m, 35.000, 1,500,000, 35000đ ...
// A suffix multiplies: k = thousand, tr / m = million.
const MULTIPLIERS: Record<string, number> = { k: 1e3, nghin: 1e3, 'nghìn': 1e3, tr: 1e6, m: 1e6, trieu: 1e6, 'triệu': 1e6 };
const AMOUNT_REGEX = /^(\d+(?:[.,]\d+)*)(k|tr|m|nghin|nghìn|trieu|triệu)?(?:đ|₫|vnd)?$/i;

// The number in front of the suffix. Three digits after each mark group the thousands: 35.000, 1,500,000, and 2.350k too
// (2,350 thousand). In front of any other suffix a mark is a decimal one: 1.2tr and 1,2tr are both 1.2 million, 1.250tr is
// 1.25 million. "35.5" alone is not an amount.
function numberOf(parts: string[], multiplier: number) {
  const grouped = /^[1-9]\d{0,2}$/.test(parts[0] ?? '') && parts.slice(1).every((part) => part.length === 3);
  if (parts.length === 1 || (grouped && multiplier <= 1e3)) return Number(parts.join(''));
  return parts.length === 2 && multiplier > 1 ? Number(parts.join('.')) : NaN;
}

// "1.2tr" -> { amount: 1200000, strong: true }, "35.000" -> { amount: 35000, strong: true }, "x" -> null.
// strong = it clearly looks like money (a suffix, a thousands mark or at least 1000). A bare small number
// like the 2 in "2 coffees 35k" is weak: a strong one wins over it.
function parseAmount(token: string) {
  const match = AMOUNT_REGEX.exec(token);
  if (!match) return null;

  const parts = match[1]!.split(/[.,]/);
  const multiplier = MULTIPLIERS[match[2]?.toLowerCase() ?? ''] ?? 1;
  const amount = Math.round(numberOf(parts, multiplier) * multiplier);
  if (!(amount > 0 && amount <= MAX_AMOUNT)) return null;
  return { amount, strong: multiplier > 1 || parts.length > 1 || amount >= 1000 };
}

// ----- Date -----
// null for a day that does not exist (31/02), or in a year the app does not work with
function realDay(year: number, month: number, day: number) {
  const text = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return isAppDay(text) ? text : null;
}

// today, yesterday (hôm nay, hôm qua), dd/mm, dd/mm/yyyy. Returns "YYYY-MM-DD" or null.
function parseDate(text: string, today: string) {
  const daysBack = DAY_WORDS.get(text.toLowerCase());
  if (daysBack !== undefined) return addDays(today, -daysBack);

  const match = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/.exec(text);
  if (!match) return null;
  const [, day, month, yearText] = match;
  const thisYear = Number(today.slice(0, 4));

  if (yearText) {
    const year = yearText.length === 2 ? 2000 + Number(yearText) : Number(yearText);
    return realDay(year, Number(month), Number(day));
  }
  // No year: this year, unless that day is still to come (an expense is not in the future), then last year
  const date = realDay(thisYear, Number(month), Number(day));
  if (!date) return null;
  return date > today ? realDay(thisYear - 1, Number(month), Number(day)) : date;
}

// ----- Category -----
// The names of each group of words, for the test that compares them with the default categories of the server
export const KEYWORD_CATEGORIES = CATEGORY_WORDS.map(({ type, names }) => ({ type, names }));

// Lower case, punctuation turned into spaces, one space at both ends: " milk tea " (so " tea " matches whole words only)
// What a category has to have to be found
type Choice = Pick<Category, '_id' | 'name' | 'type'>;

function normalize(text: string) {
  return ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
}

function hasWord(normalizedText: string, word: string) {
  return normalizedText.includes(normalize(word));
}

// The user's category with the default name of a group, or undefined. The name in the language on screen comes first:
// an older account can have its first category ("Food") next to the one the new list added ("Ăn uống").
function findDefault<Known extends Choice>({ type, names }: CategoryWords, categories: Known[], language: string) {
  for (const name of [names[language], ...Object.values(names)]) {
    const found = categories.find((c) => c.type === type && c.name.toLowerCase() === name?.toLowerCase());
    if (found) return found;
  }
  return undefined;
}

// The user's category that the text points to, or null.
// 1. The text contains a category's own name ("transport" -> Transport), the longest name first.
// 2. The text contains a keyword of a default category ("coffee" -> Food) and the user has that category.
function guessCategory(note: string, categories: Choice[], language: string) {
  const text = normalize(note);
  if (!text.trim()) return null;

  const groups = CATEGORY_WORDS.filter(({ except = [] }) => !except.some((words) => hasWord(text, words)));
  const isExcepted = (category: Choice) => CATEGORY_WORDS.some((group) => !groups.includes(group) && findDefault(group, [category], language));

  const byName = [...categories].sort((a, b) => b.name.length - a.name.length);
  const named = byName.find((category) => normalize(category.name).trim() && hasWord(text, category.name) && !isExcepted(category));
  if (named) return named;

  for (const group of groups) {
    if (!group.words.some((word) => hasWord(text, word))) continue;
    const found = findDefault(group, categories, language);
    if (found) return found;
  }
  return null;
}

// ----- Main -----
// parseQuickAdd('coffee 35k #work', { categories })
//   -> { amount: 35000, date: null, tags: ['work'], note: 'coffee', categoryId: '<id of Food>' }
// - amount: a whole number of VND, or null when no amount was found
// - date: "YYYY-MM-DD", or null when the text names no day (the form then uses today)
// - tags: lower case, valid, at most 5
// - note: the words that were not an amount, a day or a tag
// - categoryId: the guessed category, or null
// `language` is the language of the app (see findDefault).
// `today` ("YYYY-MM-DD") is a parameter only so tests do not depend on the clock.
interface Known {
  categories?: Choice[];
  language?: string;
  today?: string;
}
export function parseQuickAdd(text: string, { categories = [], language = 'en', today = todayInput() }: Known = {}) {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  const used = new Set<number>(); // positions of the tokens that became an amount, a day or a tag

  const tags: string[] = [];
  const amounts: { index: number; amount: number; strong: boolean }[] = [];
  let date: string | null = null;

  tokens.forEach((token, index) => {
    if (used.has(index)) return; // the second word of "hôm qua"

    if (token.startsWith('#')) {
      const tag = token.slice(1).toLowerCase();
      if (isTag(tag) && tags.length < MAX_TAGS) {
        used.add(index);
        if (!tags.includes(tag)) tags.push(tag);
      }
      return;
    }

    if (date === null) {
      for (const words of [tokens.slice(index, index + 2), [token]]) {
        date = parseDate(words.join(' '), today);
        if (date) {
          words.forEach((_, offset) => used.add(index + offset));
          return;
        }
      }
    }

    const amount = parseAmount(token);
    if (amount) amounts.push({ index, ...amount });
  });

  // One amount is used: the last clear one, else the last bare number
  const chosen = [...amounts].reverse().find((a) => a.strong) ?? amounts[amounts.length - 1] ?? null;
  if (chosen) used.add(chosen.index);

  const note = tokens.filter((_, index) => !used.has(index)).join(' ');
  const category = guessCategory(note, categories, language);

  return {
    amount: chosen ? chosen.amount : null,
    date,
    tags,
    note,
    categoryId: category ? category._id : null,
  };
}
