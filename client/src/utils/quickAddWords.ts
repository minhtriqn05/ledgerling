// The words that "Quick add" knows (see quickAdd.ts), in English and Vietnamese: the ones for a day and the ones that
// point to a category.

// How many days back each word for a day is
export const DAY_WORDS = new Map([['today', 0], ['yesterday', 1], ['hôm nay', 0], ['hôm qua', 1], ['hom nay', 0], ['hom qua', 1]]);

// A simple word table (English and Vietnamese) for the default categories. A word is looked for as a whole word in the
// text. The category itself is found by NAME among the user's categories, so it works only when the user still has a
// category called like that (a renamed or deleted default simply guesses nothing).
// - names: the default name in each language, because a new account gets its categories in the language of the app
//   (server/src/modules/categories/defaultCategories.ts; a test compares the two). Transport, Shopping and Bills are defaults of
//   older accounts only, which were all in English.
// - The order counts when a text holds words of two groups: "ăn cưới" is a wedding and not a meal, "thuốc lá" is not a
//   medicine, and the older groups come after the ones that replaced them.
// - except: a text with one of these is not about the group, though it holds its name or one of its words.
export interface CategoryWords {
  type: 'income' | 'expense';
  names: Record<string, string>;
  words: string[];
  except?: string[];
}
export const CATEGORY_WORDS: CategoryWords[] = [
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
