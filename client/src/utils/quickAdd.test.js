import { describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORIES } from '../../../server/src/modules/categories/defaultCategories.ts';
import { LANGUAGES } from '../i18n/languages.js';
import { KEYWORD_CATEGORIES, parseQuickAdd } from './quickAdd.js';

// The default categories of an account made before the list of the server had names in 8 languages: they were all in
// English, and such an account still has them (only the fields the parser uses)
const categories = [
  { _id: 'food', name: 'Food', type: 'expense' },
  { _id: 'transport', name: 'Transport', type: 'expense' },
  { _id: 'shopping', name: 'Shopping', type: 'expense' },
  { _id: 'bills', name: 'Bills', type: 'expense' },
  { _id: 'fun', name: 'Entertainment', type: 'expense' },
  { _id: 'salary', name: 'Salary', type: 'income' },
  { _id: 'other', name: 'Other Income', type: 'income' },
];
const today = '2026-10-31';

const parse = (text, extra = {}) => parseQuickAdd(text, { categories, today, ...extra });

describe('parseQuickAdd: the examples', () => {
  it('reads "coffee 35k #work"', () => {
    expect(parse('coffee 35k #work')).toEqual({
      amount: 35000,
      date: null,
      tags: ['work'],
      note: 'coffee',
      categoryId: 'food',
    });
  });

  it('reads "salary 15tr yesterday"', () => {
    expect(parse('salary 15tr yesterday')).toEqual({
      amount: 15000000,
      date: '2026-10-30',
      tags: [],
      note: 'salary',
      categoryId: 'salary',
    });
  });

  it('gives an empty result for an empty or blank text', () => {
    const empty = { amount: null, date: null, tags: [], note: '', categoryId: null };
    expect(parse('')).toEqual(empty);
    expect(parse('   ')).toEqual(empty);
  });
});

describe('parseQuickAdd: amounts', () => {
  it.each([
    ['35k', 35000],
    ['35K', 35000],
    ['150k', 150000],
    ['0.5k', 500],
    ['2.5k', 2500],
    ['2.350k', 2350000],
    ['1,500k', 1500000],
    ['1.250.000k', 1250000000],
    ['0.500k', 500],
    ['15tr', 15000000],
    ['1.2tr', 1200000],
    ['1,2tr', 1200000],
    ['1.25tr', 1250000],
    ['1.250tr', 1250000],
    ['2m', 2000000],
    ['1.5m', 1500000],
    ['1,5m', 1500000],
    ['35000', 35000],
    ['35.000', 35000],
    ['35,000', 35000],
    ['1.500.000', 1500000],
    ['1,500,000', 1500000],
    ['12.345.678', 12345678],
    ['35000đ', 35000],
    ['35.000₫', 35000],
    ['35kvnd', 35000],
  ])('reads %s as %i', (token, amount) => {
    expect(parse(`lunch ${token}`).amount).toBe(amount);
  });

  it('finds the amount anywhere in the text', () => {
    expect(parse('35k coffee').amount).toBe(35000);
    expect(parse('coffee with Nam 35k at the corner').amount).toBe(35000);
  });

  it.each([
    ['35.5', 'a decimal without a suffix'],
    ['1.2.3tr', 'two marks and a suffix'],
    ['12.34', 'a group that is not 3 digits'],
    ['1234.567', 'a first group longer than 3 digits'],
    ['k', 'a suffix alone'],
    ['0', 'zero'],
    ['0k', 'zero thousand'],
    ['35x', 'an unknown suffix'],
    ['1000000000000', 'more than 12 digits'],
  ])('does not take %s as an amount (%s)', (token) => {
    const result = parse(`lunch ${token}`);
    expect(result.amount).toBeNull();
    expect(result.note).toBe(`lunch ${token}`);
  });

  it('returns null when there is no amount', () => {
    expect(parse('just coffee').amount).toBeNull();
  });

  it('prefers a clear amount over a bare small number', () => {
    const result = parse('2 coffees 35k');
    expect(result.amount).toBe(35000);
    expect(result.note).toBe('2 coffees');
  });

  it('takes a bare number when it is the only one', () => {
    expect(parse('stamps 5').amount).toBe(5);
  });

  it('takes the last clear amount when there are several', () => {
    const result = parse('dinner 50k 80k');
    expect(result.amount).toBe(80000);
    expect(result.note).toBe('dinner 50k');
  });
});

describe('parseQuickAdd: dates', () => {
  it('reads today and yesterday (any case)', () => {
    expect(parse('lunch 50k today').date).toBe('2026-10-31');
    expect(parse('lunch 50k Yesterday').date).toBe('2026-10-30');
  });

  it('reads hôm nay and hôm qua, also without their marks', () => {
    expect(parse('lương 15tr hôm qua')).toMatchObject({ amount: 15000000, date: '2026-10-30', note: 'lương' });
    expect(parse('hôm nay ăn phở 50k #work')).toMatchObject({ date: '2026-10-31', note: 'ăn phở', tags: ['work'] });
    expect(parse('an pho 50k Hom qua').date).toBe('2026-10-30');
  });

  it('keeps one half of hôm qua in the note, where it is a word like any other', () => {
    expect(parse('đi qua cầu 20k')).toMatchObject({ date: null, note: 'đi qua cầu' });
    expect(parse('hôm 50k qua')).toMatchObject({ amount: 50000, date: null, note: 'hôm qua' });
  });

  it('yesterday works across a month and a year boundary', () => {
    expect(parse('lunch 50k yesterday', { today: '2026-11-01' }).date).toBe('2026-10-31');
    expect(parse('lunch 50k yesterday', { today: '2027-01-01' }).date).toBe('2026-12-31');
  });

  it('reads dd/mm in the current year', () => {
    expect(parse('lunch 50k 5/10').date).toBe('2026-10-05');
    expect(parse('lunch 50k 05/03').date).toBe('2026-03-05');
  });

  it('reads dd/mm/yyyy and dd/mm/yy', () => {
    expect(parse('lunch 50k 25/12/2025').date).toBe('2025-12-25');
    expect(parse('lunch 50k 25/12/25').date).toBe('2025-12-25');
  });

  it('uses last year for a dd/mm that is still to come', () => {
    expect(parse('lunch 50k 25/12').date).toBe('2025-12-25');
  });

  it('accepts today itself as dd/mm', () => {
    expect(parse('lunch 50k 31/10').date).toBe('2026-10-31');
  });

  it('refuses a day that does not exist and keeps it in the note', () => {
    const result = parse('lunch 50k 31/02');
    expect(result.date).toBeNull();
    expect(result.note).toBe('lunch 31/02');
    expect(parse('lunch 50k 45/10').date).toBeNull();
    expect(parse('lunch 50k 29/02/2025').date).toBeNull(); // 2025 is not a leap year
  });

  it('refuses a year the API would not take', () => {
    expect(parse('lunch 50k 01/02/1950')).toMatchObject({ date: null, note: 'lunch 01/02/1950' });
    expect(parse('lunch 50k 01/02/2101').date).toBeNull();
    expect(parse('lunch 50k 01/02/1970').date).toBe('1970-02-01');
  });

  it('reads 29/02 in a leap year', () => {
    expect(parse('lunch 50k 29/02/2028').date).toBe('2028-02-29');
  });

  it('uses the first day when there are two', () => {
    const result = parse('lunch 50k today yesterday');
    expect(result.date).toBe('2026-10-31');
    expect(result.note).toBe('lunch yesterday');
  });

  it('does not mistake a day for an amount', () => {
    const result = parse('lunch 5/10');
    expect(result.amount).toBeNull();
    expect(result.date).toBe('2026-10-05');
  });
});

describe('parseQuickAdd: tags', () => {
  it('reads several tags, in lower case, without the #', () => {
    expect(parse('lunch 50k #Work #team-lunch #q4').tags).toEqual(['work', 'team-lunch', 'q4']);
  });

  it('removes a repeated tag', () => {
    expect(parse('lunch 50k #work #WORK').tags).toEqual(['work']);
  });

  it('keeps at most 5 tags; the rest stay in the note', () => {
    const result = parse('x 50k #a #b #c #d #e #f');
    expect(result.tags).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(result.note).toBe('x #f');
  });

  it('leaves a tag the API would refuse in the note', () => {
    const result = parse('lunch 50k #team_lunch # #này');
    expect(result.tags).toEqual([]);
    expect(result.note).toBe('lunch #team_lunch # #này');
  });

  it('refuses a tag longer than 20 characters', () => {
    const long = 'a'.repeat(21);
    expect(parse(`lunch 50k #${long}`).tags).toEqual([]);
    expect(parse(`lunch 50k #${'a'.repeat(20)}`).tags).toHaveLength(1);
  });

  it('a tag made of digits is a tag, not an amount', () => {
    const result = parse('lunch 50k #2024');
    expect(result.tags).toEqual(['2024']);
    expect(result.amount).toBe(50000);
  });
});

describe('parseQuickAdd: the category', () => {
  it.each([
    ['coffee 35k', 'food'],
    ['Cà phê sữa 30k', 'food'],
    ['lunch 60k', 'food'],
    ['milk tea 45k', 'food'],
    ['grab to the airport 120k', 'transport'],
    ['xăng 50k', 'transport'],
    ['shopee order 200k', 'shopping'],
    ['electricity 800k', 'bills'],
    ['wifi 250k', 'bills'],
    ['netflix 260k', 'fun'],
    ['salary 15tr', 'salary'],
    ['lương 12tr', 'salary'],
    ['bonus 2tr', 'other'],
  ])('guesses the category of "%s"', (text, id) => {
    expect(parse(text).categoryId).toBe(id);
  });

  it('matches a whole word only ("tea" is not in "steam")', () => {
    expect(parse('steam 100k').categoryId).toBeNull();
    expect(parse('tea 20k').categoryId).toBe('food');
  });

  it('guesses nothing for an unknown word', () => {
    expect(parse('zzz 35k').categoryId).toBeNull();
    expect(parse('35k').categoryId).toBeNull();
  });

  it('does not use the tags to guess', () => {
    expect(parse('zzz 35k #coffee').categoryId).toBeNull();
  });

  it('uses the name of one of the user\'s own categories first', () => {
    const mine = [...categories, { _id: 'pets', name: 'Pets', type: 'expense' }, { _id: 'gym', name: 'Gym', type: 'expense' }];
    expect(parse('pets 300k', { categories: mine }).categoryId).toBe('pets');
    expect(parse('GYM monthly 400k', { categories: mine }).categoryId).toBe('gym');
  });

  it('a category name wins over a keyword', () => {
    const mine = [...categories, { _id: 'coffee', name: 'Coffee', type: 'expense' }];
    expect(parse('coffee 35k', { categories: mine }).categoryId).toBe('coffee');
  });

  it('finds a name made of several words', () => {
    expect(parse('other income 1tr').categoryId).toBe('other');
  });

  it('guesses nothing when the user no longer has the default category', () => {
    const withoutFood = categories.filter((c) => c._id !== 'food');
    expect(parse('coffee 35k', { categories: withoutFood }).categoryId).toBeNull();
  });

  it('guesses nothing without categories', () => {
    expect(parse('coffee 35k', { categories: [] }).categoryId).toBeNull();
  });

  it('does not take a category of the other type for a keyword', () => {
    const salaryAsExpense = [{ _id: 'x', name: 'Salary', type: 'expense' }];
    // the name matches, so it is found by name; the keyword table alone would need an income "Salary"
    expect(parse('salary 15tr', { categories: salaryAsExpense }).categoryId).toBe('x');
    expect(parse('bonus 1tr', { categories: [{ _id: 'y', name: 'Other Income', type: 'expense' }] }).categoryId).toBeNull();
  });
});

describe('parseQuickAdd: the note', () => {
  it('is what is left after the amount, the day and the tags', () => {
    expect(parse('Lunch  with   Nam 85k yesterday #work').note).toBe('Lunch with Nam');
  });

  it('is empty when the text is only an amount', () => {
    expect(parse('35k').note).toBe('');
  });
});

// The categories a new account starts with, named in the language of the app at sign-up. The list is the one of the
// server, without the two types Quick add never gets: it leaves out the debt categories, and the API does not list the
// savings one. The id says which default it is: 'vi-food' is Ăn uống.
const defaultsIn = (language) =>
  DEFAULT_CATEGORIES.filter(({ type }) => type !== 'debt' && type !== 'saving').map(({ key, type, names }) => ({
    _id: `${language}-${key}`,
    name: names[language],
    type,
  }));

// The name of the category a text goes to in a new account of this language, or null
function guessIn(language, text) {
  const list = defaultsIn(language);
  const { categoryId } = parse(text, { categories: list, language });
  return list.find((category) => category._id === categoryId)?.name ?? null;
}

describe('parseQuickAdd: the categories of a new account', () => {
  it.each([
    ['coffee 35k', 'Food'],
    ['groceries 250k', 'Food'],
    ['new shoes 800k', 'Clothing'],
    ['jeans 500k', 'Clothing'],
    ['wedding of Lan 1tr', 'Weddings & funerals'],
    ['gift for mum 300k', 'Weddings & funerals'],
    ['dentist 500k', 'Health'],
    ['gym 400k', 'Health'],
    ['electricity 800k', 'Home'],
    ['rent 4tr', 'Home'],
    ['netflix 260k', 'Entertainment'],
    ['hotel in Hue 1.2tr', 'Entertainment'],
    ['tuition 5tr', 'Self-improvement'],
    ['two books 200k', 'Self-improvement'],
    ['card fee 50k', 'Bank'],
    ['other 50k', 'Other'],
    ['salary 15tr', 'Salary'],
    ['bonus 2tr', 'Bonus'],
    ['gift from dad 500k', 'Gifts'],
    ['dividend 1tr', 'Interest'],
    ['savings interest 100k', 'Savings interest'],
    ['refund 150k', 'Other Income'],
    ['freelance 3tr', 'Other Income'],
  ])('in English, "%s" goes to %s', (text, name) => {
    expect(guessIn('en', text)).toBe(name);
  });

  it.each([
    ['cà phê 35k', 'Ăn uống'],
    ['ăn trưa 60k', 'Ăn uống'],
    ['đi chợ 200k', 'Ăn uống'],
    ['áo khoác 450k', 'Trang phục'],
    ['giày thể thao 1tr', 'Trang phục'],
    ['mừng cưới 500k', 'Hiếu hỉ'],
    ['quà sinh nhật 300k', 'Hiếu hỉ'],
    ['mua thuốc 50k', 'Sức khoẻ'],
    ['khám răng 500k', 'Sức khoẻ'],
    ['sức khỏe 100k', 'Sức khoẻ'], // the other way to write it
    ['hiếu hỷ 500k', 'Hiếu hỉ'],
    ['tiền điện 800k', 'Nhà cửa'],
    ['tiền trọ 3tr', 'Nhà cửa'],
    ['xem phim 120k', 'Hưởng thụ'],
    ['du lịch Đà Lạt 2tr', 'Hưởng thụ'],
    ['học phí 5tr', 'Phát triển bản thân'],
    ['mua sách 150k', 'Phát triển bản thân'],
    ['phí thẻ 50k', 'Ngân hàng'],
    ['lãi vay 300k', 'Ngân hàng'],
    ['lương tháng 12 15tr', 'Lương'],
    ['thưởng Tết 5tr', 'Thưởng'],
    ['được biếu 200k', 'Được tặng'],
    ['nhận lãi 100k', 'Tiền lãi'],
    ['cổ tức 1tr', 'Tiền lãi'],
  ])('in Vietnamese, "%s" goes to %s', (text, name) => {
    expect(guessIn('vi', text)).toBe(name);
  });

  // A text can hold words of two categories: the more exact one comes first
  it.each([
    ['vi', 'ăn cưới 500k', 'Hiếu hỉ', 'Ăn uống'],
    ['vi', 'thuốc lá 30k', 'Hưởng thụ', 'Sức khoẻ'],
    ['vi', 'trả lãi 200k', 'Ngân hàng', 'Tiền lãi'],
    ['vi', 'trả tiền lãi vay 200k', 'Ngân hàng', 'Tiền lãi'],
    ['vi', 'ngân hàng trả lãi tiết kiệm 100k', 'Lãi tiết kiệm', 'Ngân hàng'],
    ['en', 'loan interest 300k', 'Bank', 'Interest'],
    ['vi', 'lãi tiết kiệm 100k', 'Lãi tiết kiệm', 'Tiền lãi'],
    ['en', 'wedding gift 500k', 'Weddings & funerals', 'Gifts'],
    ['en', 'wedding gift from Lan 500k', 'Gifts', 'Weddings & funerals'],
  ])('(%s) "%s" goes to %s and not to %s', (language, text, name) => {
    expect(guessIn(language, text)).toBe(name);
  });

  it('never takes interest to pay for an income, also without the category Bank', () => {
    const withoutBank = defaultsIn('vi').filter((category) => category.name !== 'Ngân hàng');
    expect(parse('tiền lãi vay 300k', { categories: withoutBank, language: 'vi' }).categoryId).toBeNull();
  });

  it('puts a refund in the income "Khác" and not in the expense of the same name', () => {
    expect(parse('hoàn tiền 150k', { categories: defaultsIn('vi'), language: 'vi' }).categoryId).toBe('vi-otherIncome');
  });

  it.each(LANGUAGES.map(({ name, code }) => [name, code]))('understands English and Vietnamese words in an account made in %s', (_name, code) => {
    const guess = (text) => parse(text, { categories: defaultsIn(code), language: code }).categoryId;
    expect(guess('coffee 35k')).toBe(`${code}-food`);
    expect(guess('tiền điện 800k')).toBe(`${code}-home`);
    expect(guess('salary 15tr')).toBe(`${code}-salary`);
  });

  it('guesses nothing for a word of a category that new accounts do not have any more', () => {
    for (const text of ['grab 50k', 'shopee 200k', 'insurance 1tr']) {
      expect(guessIn('en', text)).toBeNull();
      expect(guessIn('vi', text)).toBeNull();
    }
  });
});

describe('parseQuickAdd: an older account that got the new categories too', () => {
  // It keeps Food, Transport ... and has Ăn uống, Nhà cửa ... next to them
  const both = [...categories, ...defaultsIn('vi')];
  const guess = (text, language) => parse(text, { categories: both, language }).categoryId;

  it('uses the category in the language of the app when it has the same default twice', () => {
    expect(guess('cà phê 35k', 'vi')).toBe('vi-food');
    expect(guess('cà phê 35k', 'en')).toBe('food');
    expect(guess('luong 15tr', 'vi')).toBe('vi-salary');
    expect(guess('luong 15tr', 'en')).toBe('salary');
  });

  it('goes to the category whose own name was typed, whatever the language of the app', () => {
    expect(guess('food 50k', 'vi')).toBe('food');
    expect(guess('ăn uống 50k', 'en')).toBe('vi-food');
  });

  it('prefers a new category to the older one it replaced', () => {
    expect(guess('wifi 250k', 'vi')).toBe('vi-home'); // not Bills
    expect(guess('shoes 800k', 'vi')).toBe('vi-clothing'); // not Shopping
    expect(guess('bonus 2tr', 'vi')).toBe('vi-bonus'); // not Other Income
  });

  it('still finds the older categories, which only have an English name', () => {
    expect(guess('grab 50k', 'vi')).toBe('transport');
    expect(guess('shopee 200k', 'vi')).toBe('shopping');
    expect(guess('insurance 1tr', 'vi')).toBe('bills');
  });

  it('takes a default in another language when there is none in the language of the app', () => {
    expect(parse('cà phê 35k', { categories, language: 'vi' }).categoryId).toBe('food');
    expect(parse('coffee 35k', { categories: defaultsIn('vi'), language: 'de' }).categoryId).toBe('vi-food');
  });
});

// A default category is found by its name, so the names here must be the ones the server gives to a new account
describe('the names in the keyword table', () => {
  const inEveryLanguage = ({ names }) => Object.keys(names).length > 1;

  it.each(KEYWORD_CATEGORIES.filter(inEveryLanguage).map(({ type, names }) => [type, names.en, names]))(
    'are the names of the server in the 8 languages (%s, %s)',
    (type, english, names) => {
      const onServer = DEFAULT_CATEGORIES.find((category) => category.type === type && category.names.en === english);
      expect(names).toEqual(onServer?.names);
      expect(Object.keys(names).sort()).toEqual(LANGUAGES.map(({ code }) => code).sort());
    }
  );

  it('are only in English for the older categories, which the server gives to nobody any more', () => {
    const older = KEYWORD_CATEGORIES.filter((group) => !inEveryLanguage(group)).map(({ names }) => names.en);
    expect(older).toEqual(['Transport', 'Shopping', 'Bills']);
    expect(DEFAULT_CATEGORIES.filter(({ names }) => older.includes(names.en))).toEqual([]);
  });
});
