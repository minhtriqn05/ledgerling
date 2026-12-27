import { isEmojiIcon } from './categoryIcons.ts';

// The emoji of the old icon picker. Categories saved back then still store one of them; utils/categoryIcons.ts shows
// them as line icons. Every entry is one emoji (checked by emoji.test.ts), which the API still accepts for Category.icon.
export const EMOJI_CHOICES = [
  // Food and drink
  '🍜', '🍔', '🍕', '☕', '🍺', '🛒', '🍎', '🍰',
  // Getting around
  '🚌', '🚗', '⛽', '🏍️', '✈️', '🚆',
  // Home and bills
  '🏠', '🧾', '💡', '📱', '💧', '📶',
  // Shopping and gifts
  '🛍️', '👕', '🎁', '📚',
  // Fun and sport
  '🎬', '🎮', '🎵', '🏋️', '⚽', '🎤',
  // Health, school, pets, care
  '💊', '🏥', '🎓', '🐶', '💇',
  // Money
  '💰', '💵', '💼', '📈', '💳',
];

// "🍜 Food" when the category stores an emoji, otherwise just "Food". For plain text: select options, labels.
// (Line icons are drawn by CategoryMark; a <select> cannot show them.)
export function categoryLabel(category: { name: string; icon?: string | null }) {
  return isEmojiIcon(category.icon) ? `${category.icon} ${category.name}` : category.name;
}
