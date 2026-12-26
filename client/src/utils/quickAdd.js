// Reads a line typed in "Quick add" like "coffee 35k #work" or "salary 15tr yesterday".
// Nothing here talks to the server: it is plain text in, a plain object out (see quickAdd.test.js).
import { MAX_AMOUNT } from './validators.js';
import { todayInput } from './vnDate.js';

const MAX_TAGS = 5;
const TAG_REGEX = /^[a-z0-9-]{1,20}$/;

// ----- Amount -----
// 35k, 1.2tr, 1,2tr, 2m, 35.000, 1,500,000, 35000đ ...
// A suffix multiplies: k = thousand, tr / m = million.
const MULTIPLIERS = { k: 1e3, nghin: 1e3, 'nghìn': 1e3, tr: 1e6, m: 1e6, trieu: 1e6, 'triệu': 1e6 };
const AMOUNT_REGEX = /^(\d+(?:[.,]\d+)*)(k|tr|m|nghin|nghìn|trieu|triệu)?(?:đ|₫|vnd)?$/i;

// "1.2tr" -> { amount: 1200000, strong: true }, "35.000" -> { amount: 35000, strong: true }, "x" -> null.
// strong = it clearly looks like money (a suffix, a thousands mark or at least 1000). A bare small number
// like the 2 in "2 coffees 35k" is weak: a strong one wins over it.
function parseAmount(token) {
  const match = AMOUNT_REGEX.exec(token);
  if (!match) return null;

  const parts = match[1].split(/[.,]/);
  const suffix = match[2]?.toLowerCase();
  let amount;

  if (suffix) {
    // With a suffix, one "." or "," is a decimal mark: 1.2tr and 1,2tr are both 1.2 million.
    if (parts.length > 2) return null;
    amount = Math.round(Number(parts.length === 2 ? `${parts[0]}.${parts[1]}` : parts[0]) * MULTIPLIERS[suffix]);
  } else if (parts.length === 1) {
    amount = Number(parts[0]);
  } else {
    // Without a suffix, "." and "," only group thousands: 35.000, 1,500,000. "35.5" is not an amount.
    const grouped = parts[0].length <= 3 && parts.slice(1).every((part) => part.length === 3);
    if (!grouped) return null;
    amount = Number(parts.join(''));
  }

  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) return null;
  return { amount, strong: Boolean(suffix) || parts.length > 1 || amount >= 1000 };
}

// ----- Date -----
// The words for a day, with how many days back it is
const DAY_WORDS = new Map([['today', 0], ['yesterday', 1], ['hôm nay', 0], ['hôm qua', 1], ['hom nay', 0], ['hom qua', 1]]);

function shiftDay(day, delta) {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date + delta)).toISOString().slice(0, 10);
}

function realDay(year, month, day) {
  const text = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const date = new Date(Date.UTC(year, month - 1, day));
  // 31/02 has the right shape but Date quietly turns it into 3 March
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text ? text : null;
}

// today, yesterday (hôm nay, hôm qua), dd/mm, dd/mm/yyyy. Returns "YYYY-MM-DD" or null.
function parseDate(text, today) {
  const daysBack = DAY_WORDS.get(text.toLowerCase());
  if (daysBack !== undefined) return shiftDay(today, -daysBack);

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
// A simple word table (English and Vietnamese) for the default categories. A word is looked for as a whole word in the
// text. The category itself is found by NAME among the user's categories, so it works only when the user still has a
// category called like that (a renamed or deleted default simply guesses nothing).
// - names: the default name in each language, because a new account gets its categories in the language of the app
//   (server/src/utils/defaultCategories.js; a test compares the two). Transport, Shopping and Bills are defaults of
//   older accounts only, which were all in English.
// - The order counts when a text holds words of two groups: "ăn cưới" is a wedding and not a meal, "thuốc lá" is not a
//   medicine, and the older groups come after the ones that replaced them.
// - except: a text with one of these is not about the group, though it holds its name or one of its words.
const KEYWORDS = [
  {
    type: 'income',
    names: {
      en: 'Gifts', vi: 'Được tặng', fr: 'Cadeaux reçus', de: 'Geschenke', es: 'Regalos recibidos',
      'zh-CN': '收到的礼金', ja: 'もらったお金', ko: '선물 받은 돈',
    },
    words: ['gift from', 'gift money', 'được cho', 'được biếu'],
  },
  {
    type: 'expense',
    names: {
      en: 'Weddings & funerals', vi: 'Hiếu hỉ', fr: 'Mariages et deuils', de: 'Hochzeiten & Trauerfälle',
      es: 'Bodas y funerales', 'zh-CN': '婚丧礼金', ja: '冠婚葬祭', ko: '경조사',
    },
    words: ['wedding', 'funeral', 'gift', 'cưới', 'đám tang', 'phúng điếu', 'giỗ', 'đầy tháng', 'thôi nôi', 'quà', 'hiếu hỷ'],
  },
  {
    type: 'expense',
    names: {
      en: 'Entertainment', vi: 'Hưởng thụ', fr: 'Loisirs', de: 'Freizeit', es: 'Ocio', 'zh-CN': '休闲娱乐', ja: '娯楽', ko: '여가',
    },
    words: [
      'movie', 'movies', 'cinema', 'game', 'games', 'netflix', 'spotify', 'concert', 'karaoke', 'party', 'youtube',
      'phim', 'du lịch', 'travel', 'trip', 'hotel', 'khách sạn', 'thuốc lá',
    ],
  },
  {
    type: 'expense',
    names: {
      en: 'Food', vi: 'Ăn uống', fr: 'Alimentation', de: 'Essen & Trinken', es: 'Comida', 'zh-CN': '餐饮', ja: '食費', ko: '식비',
    },
    words: [
      'coffee', 'cafe', 'café', 'cà phê', 'ca phe', 'lunch', 'dinner', 'breakfast', 'brunch', 'pho', 'phở', 'bún',
      'cơm', 'restaurant', 'snack', 'tea', 'trà', 'milk tea', 'boba', 'pizza', 'burger', 'noodle', 'noodles', 'food',
      'drink', 'beer', 'bia', 'grocery', 'groceries', 'market', 'chợ', 'ăn', 'uống', 'bánh', 'nhậu', 'siêu thị',
    ],
  },
  {
    type: 'expense',
    names: {
      en: 'Clothing', vi: 'Trang phục', fr: 'Vêtements', de: 'Kleidung', es: 'Ropa', 'zh-CN': '服饰', ja: '衣服', ko: '의류',
    },
    words: ['clothes', 'shirt', 'shoes', 'shoe', 'dress', 'jeans', 'quần', 'áo', 'váy', 'giày', 'dép'],
  },
  {
    type: 'expense',
    names: {
      en: 'Health', vi: 'Sức khoẻ', fr: 'Santé', de: 'Gesundheit', es: 'Salud', 'zh-CN': '医疗健康', ja: '健康', ko: '건강',
    },
    words: [
      'doctor', 'hospital', 'medicine', 'pharmacy', 'dentist', 'gym', 'thuốc', 'khám', 'bác sĩ', 'bệnh viện', 'nha khoa',
      'sức khỏe',
    ],
  },
  {
    type: 'expense',
    names: { en: 'Home', vi: 'Nhà cửa', fr: 'Logement', de: 'Wohnen', es: 'Hogar', 'zh-CN': '住房', ja: '住まい', ko: '주거' },
    words: [
      'electricity', 'electric', 'water', 'internet', 'wifi', 'rent', 'phone', 'bill', 'bills', 'furniture',
      'tiền điện', 'tiền nước', 'tiền nhà', 'tiền trọ', 'tiền mạng', 'thuê nhà', 'điện thoại',
    ],
  },
  {
    type: 'expense',
    names: {
      en: 'Self-improvement', vi: 'Phát triển bản thân', fr: 'Développement personnel', de: 'Weiterbildung',
      es: 'Desarrollo personal', 'zh-CN': '自我提升', ja: '自己投資', ko: '자기계발',
    },
    words: ['tuition', 'course', 'class', 'book', 'books', 'học', 'sách'],
  },
  {
    type: 'expense',
    names: { en: 'Bank', vi: 'Ngân hàng', fr: 'Banque', de: 'Bank', es: 'Banco', 'zh-CN': '银行', ja: '銀行', ko: '은행' },
    words: ['card fee', 'loan interest', 'phí thẻ', 'phí chuyển khoản', 'lãi vay', 'trả lãi'],
  },
  {
    type: 'expense',
    names: { en: 'Transport' },
    words: ['grab', 'taxi', 'uber', 'bus', 'xe', 'xăng', 'petrol', 'fuel', 'parking', 'train', 'flight', 'toll', 'metro', 'gojek'],
  },
  {
    type: 'expense',
    names: { en: 'Shopping' },
    words: ['shopping', 'clothes', 'shirt', 'shoes', 'shoe', 'bag', 'shopee', 'lazada', 'tiki', 'amazon', 'mall', 'gift', 'book', 'books'],
  },
  {
    type: 'expense',
    names: { en: 'Bills' },
    words: ['electricity', 'electric', 'water', 'internet', 'wifi', 'rent', 'phone', 'bill', 'bills', 'tuition', 'insurance'],
  },
  {
    type: 'income',
    names: { en: 'Salary', vi: 'Lương', fr: 'Salaire', de: 'Gehalt', es: 'Salario', 'zh-CN': '工资', ja: '給料', ko: '급여' },
    words: ['salary', 'lương', 'luong', 'payroll', 'wage', 'paycheck'],
  },
  {
    type: 'income',
    names: { en: 'Bonus', vi: 'Thưởng', fr: 'Prime', de: 'Bonus', es: 'Bonificación', 'zh-CN': '奖金', ja: 'ボーナス', ko: '보너스' },
    words: ['bonus', 'thưởng'],
  },
  {
    type: 'income',
    names: { en: 'Interest', vi: 'Tiền lãi', fr: 'Intérêts', de: 'Zinsen', es: 'Intereses', 'zh-CN': '利息', ja: '利息', ko: '이자' },
    words: ['interest', 'dividend', 'lãi', 'cổ tức'],
    // Interest the user pays is an expense (Bank)
    except: ['loan interest', 'lãi vay', 'trả lãi', 'trả tiền lãi'],
  },
  {
    type: 'income',
    names: {
      en: 'Other Income', vi: 'Khác', fr: 'Autres revenus', de: 'Sonstige Einnahmen', es: 'Otros ingresos',
      'zh-CN': '其他收入', ja: 'その他の収入', ko: '기타 수입',
    },
    words: ['refund', 'freelance', 'cashback', 'hoàn tiền', 'bonus', 'thưởng', 'interest', 'dividend'],
  },
];

// The name in every language, for the test that compares this table with the default categories of the server
export const KEYWORD_CATEGORIES = KEYWORDS.map(({ type, names }) => ({ type, names }));

// Lower case, punctuation turned into spaces, one space at both ends: " milk tea " (so " tea " matches whole words only)
function normalize(text) {
  return ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
}

function hasWord(normalizedText, word) {
  return normalizedText.includes(normalize(word));
}

// The user's category with the default name of a group, or undefined. The name in the language on screen comes first:
// an older account can have its first category ("Food") next to the one the new list added ("Ăn uống").
function findDefault({ type, names }, categories, language) {
  for (const name of [names[language], ...Object.values(names)]) {
    const found = categories.find((c) => c.type === type && c.name.toLowerCase() === name?.toLowerCase());
    if (found) return found;
  }
  return undefined;
}

// The user's category that the text points to, or null.
// 1. The text contains a category's own name ("transport" -> Transport), the longest name first.
// 2. The text contains a keyword of a default category ("coffee" -> Food) and the user has that category.
function guessCategory(note, categories, language) {
  const text = normalize(note);
  if (!text.trim()) return null;

  const groups = KEYWORDS.filter(({ except = [] }) => !except.some((words) => hasWord(text, words)));
  const isExcepted = (category) => KEYWORDS.some((group) => !groups.includes(group) && findDefault(group, [category], language));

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
export function parseQuickAdd(text, { categories = [], language = 'en', today = todayInput() } = {}) {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  const used = new Set(); // positions of the tokens that became an amount, a day or a tag

  const tags = [];
  const amounts = [];
  let date = null;

  tokens.forEach((token, index) => {
    if (used.has(index)) return; // the second word of "hôm qua"

    if (token.startsWith('#')) {
      const tag = token.slice(1).toLowerCase();
      if (TAG_REGEX.test(tag) && tags.length < MAX_TAGS) {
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
