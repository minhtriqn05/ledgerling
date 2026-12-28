// The icons a category can use, in groups (the picker in the category form).
// A name is what the API stores in Category.icon, so a name must never change; the server has the same list
// in server/src/modules/categories/categoryIcons.ts, and categoryIcons.test.ts checks that the two stay equal.
// A group's title is the translation key icons.groups.<id>.
export const ICON_GROUPS: { id: string; icons: string[] }[] = [
  { id: 'food', icons: ['utensils', 'coffee', 'pizza', 'beer', 'apple', 'shopping-basket'] },
  { id: 'transport', icons: ['bus', 'car', 'bike', 'fuel', 'train-front', 'motorbike'] },
  { id: 'bills', icons: ['receipt', 'zap', 'droplets', 'wifi', 'smartphone', 'landmark', 'calendar'] },
  { id: 'shopping', icons: ['shopping-bag', 'shirt', 'gift', 'credit-card', 'red-envelope'] },
  { id: 'entertainment', icons: ['clapperboard', 'gamepad-2', 'music', 'ticket', 'popcorn'] },
  { id: 'health', icons: ['heart-pulse', 'pill', 'dumbbell', 'stethoscope'] },
  { id: 'education', icons: ['graduation-cap', 'book-open', 'pencil'] },
  { id: 'home', icons: ['house', 'sofa', 'wrench', 'paw-print'] },
  { id: 'travel', icons: ['plane', 'luggage', 'map-pin', 'hotel'] },
  {
    id: 'income',
    icons: [
      'banknote', 'wallet', 'briefcase', 'trending-up', 'piggy-bank', 'hand-coins',
      'coins', 'star', 'percent', 'sprout', 'arrow-in', 'arrow-out',
    ],
  },
  { id: 'other', icons: ['tag', 'circle-dollar-sign', 'shapes'] },
];

export const ICON_NAMES = ICON_GROUPS.flatMap((group) => group.icons);
const KNOWN = new Set(ICON_NAMES);

// Shown when a category has no icon and its name gives no hint.
export const GENERIC_ICON_NAME = 'shapes';

// Older categories store an emoji from the previous picker. They are shown as the matching picture, so all of them
// look the same; the stored value is not touched. Any other emoji is shown as it is.
const EMOJI_TO_ICON: Record<string, string> = {
  '🍜': 'utensils', '🍔': 'utensils', '🍕': 'pizza', '☕': 'coffee', '🍺': 'beer', '🛒': 'shopping-basket', '🍎': 'apple', '🍰': 'utensils',
  '🚌': 'bus', '🚗': 'car', '⛽': 'fuel', '🏍️': 'motorbike', '✈️': 'plane', '🚆': 'train-front',
  '🏠': 'house', '🧾': 'receipt', '💡': 'zap', '📱': 'smartphone', '💧': 'droplets', '📶': 'wifi',
  '🛍️': 'shopping-bag', '👕': 'shirt', '🎁': 'gift', '📚': 'book-open',
  '🎬': 'clapperboard', '🎮': 'gamepad-2', '🎵': 'music', '🏋️': 'dumbbell', '⚽': 'dumbbell', '🎤': 'music',
  '💊': 'pill', '🏥': 'stethoscope', '🎓': 'graduation-cap', '🐶': 'paw-print', '💇': 'shirt',
  '💰': 'banknote', '💵': 'banknote', '💼': 'briefcase', '📈': 'trending-up', '💳': 'credit-card',
};

// Words in a category name -> an icon, for categories without one (the first match wins, so specific words come first).
// English and Vietnamese with and without accents, because those are the names people type here.
const NAME_HINTS: [icon: string, hints: string[]][] = [
  ['coffee', ['coffee', 'cafe', 'caphe', 'tra sua', 'milk tea']],
  ['beer', ['beer', 'bia', 'bar', 'pub', 'drink', 'nhau']],
  ['pizza', ['pizza', 'fast food', 'snack', 'an vat']],
  ['shopping-basket', ['grocer', 'supermarket', 'market', 'di cho', 'sieu thi', 'thuc pham']],
  ['utensils', ['food', 'meal', 'eat', 'restaurant', 'dining', 'lunch', 'dinner', 'breakfast', 'an uong', 'do an', 'com', 'quan an']],
  ['fuel', ['fuel', 'gas', 'petrol', 'xang']],
  ['train-front', ['train', 'metro', 'subway', 'tau']],
  ['bike', ['bike', 'bicycle', 'xe dap']],
  ['motorbike', ['motorbike', 'motorcycle', 'scooter', 'xe may', 'grab', 'taxi']],
  ['car', ['car', 'parking', 'gui xe', 'o to']],
  ['bus', ['transport', 'bus', 'commute', 'travel card', 'di lai', 'xe buyt', 'di chuyen']],
  ['zap', ['electric', 'power', 'dien']],
  ['droplets', ['water', 'nuoc']],
  ['wifi', ['internet', 'wifi', 'broadband', 'mang']],
  ['smartphone', ['phone', 'mobile', 'dien thoai']],
  ['landmark', ['tax', 'bank', 'loan', 'insurance', 'thue', 'ngan hang', 'bao hiem', 'vay']],
  ['receipt', ['bill', 'utilit', 'subscription', 'invoice', 'hoa don', 'dang ky']],
  ['shirt', ['cloth', 'fashion', 'apparel', 'quan ao', 'thoi trang']],
  ['gift', ['gift', 'present', 'bonus', 'qua', 'thuong', 'other income']],
  ['credit-card', ['credit', 'card', 'the tin dung']],
  ['shopping-bag', ['shop', 'mua sam', 'mua do']],
  ['clapperboard', ['entertain', 'movie', 'cinema', 'film', 'giai tri', 'phim']],
  ['gamepad-2', ['game', 'tro choi']],
  ['music', ['music', 'concert', 'nhac']],
  ['ticket', ['ticket', 'event', 've ']],
  ['dumbbell', ['gym', 'sport', 'fitness', 'the thao', 'the duc']],
  ['pill', ['medicine', 'pharmacy', 'thuoc']],
  ['stethoscope', ['doctor', 'hospital', 'clinic', 'bac si', 'benh vien', 'kham']],
  ['heart-pulse', ['health', 'medical', 'suc khoe', 'y te']],
  ['graduation-cap', ['education', 'school', 'tuition', 'university', 'course', 'giao duc', 'hoc phi', 'truong', 'khoa hoc']],
  ['book-open', ['book', 'study', 'sach', 'hoc']],
  ['paw-print', ['pet', 'dog', 'cat', 'thu cung', 'cho meo']],
  ['sofa', ['furniture', 'noi that']],
  ['wrench', ['repair', 'maintenance', 'sua chua']],
  ['house', ['home', 'house', 'rent', 'housing', 'nha', 'tien nha', 'thue nha']],
  ['plane', ['flight', 'plane', 'may bay', 've may bay']],
  ['hotel', ['hotel', 'khach san']],
  ['luggage', ['travel', 'trip', 'vacation', 'holiday', 'du lich']],
  ['banknote', ['salary', 'wage', 'payroll', 'paycheck', 'luong']],
  ['briefcase', ['freelance', 'business', 'work', 'job', 'cong viec', 'kinh doanh']],
  ['trending-up', ['invest', 'stock', 'dividend', 'dau tu', 'co phieu']],
  ['piggy-bank', ['saving', 'tiet kiem']],
  ['hand-coins', ['interest', 'refund', 'lai', 'hoan tien']],
  ['wallet', ['income', 'allowance', 'thu nhap', 'tro cap']],
];

// "Sức khoẻ" -> "suc khoe"
function plainText(text: string) {
  return text
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim();
}

// A hint matches the start of a word, so "car" finds "Car wash" but not "Scarf", and "bill" finds "Bills".
function matches(name: string, hint: string) {
  return ` ${name}`.includes(` ${hint}`);
}

// The icon name that fits a category name, or the generic one.
export function guessIconName(name = '') {
  const plain = plainText(name);
  const found = NAME_HINTS.find(([, hints]) => hints.some((hint) => matches(plain, hint)));
  return found ? found[0] : GENERIC_ICON_NAME;
}

// True for a value like "🍜" that is stored in Category.icon instead of an icon name.
export function isEmojiIcon(icon?: string | null): icon is string {
  return Boolean(icon) && !/^[a-z0-9-]+$/.test(icon!);
}

// What to draw for a category: the name of a picture (components/CategoryMark), or an emoji without a matching one.
//   1. A name from the set. 2. An emoji of the old picker: its picture. 3. Another emoji: itself.
//   4. No icon: a guess from the category name. A name the client does not know (a newer version) is treated the same.
interface WithIcon {
  icon?: string | null;
  name?: string;
}

export function resolveCategoryIcon({ icon, name }: WithIcon = {}): { picture: string; emoji?: undefined } | { picture?: undefined; emoji: string } {
  if (icon && KNOWN.has(icon)) return { picture: icon };
  if (isEmojiIcon(icon)) {
    const mapped = EMOJI_TO_ICON[icon];
    return mapped ? { picture: mapped } : { emoji: icon };
  }
  return { picture: guessIconName(name) };
}

// The value the picker shows as selected: the icon name, also for an old emoji. Null for "Auto".
export function selectedIconName(icon?: string | null) {
  if (!icon) return null;
  if (KNOWN.has(icon)) return icon;
  return EMOJI_TO_ICON[icon] ?? null;
}
