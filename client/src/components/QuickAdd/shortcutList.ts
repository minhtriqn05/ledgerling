import type { TFunction } from 'i18next';
import type { User } from '../../api/types.ts';
import { navItems } from '../../config/navItems.ts';

// Every keyboard shortcut of the app, for the list that the ? key opens. Keep it in step with the keys in
// components/AppLayout (AppLayout.tsx, useSharedDialogs.ts) and pages/transactions/useRowKeys.ts.
// keys: the caps to draw. then: the second one is pressed after the first, not one or the other.
export interface Shortcut {
  keys: string[];
  label: string;
  then?: boolean;
}

const EVERYWHERE = { N: 'quickAdd', '/': 'search', 'Ctrl K, ⌘ K': 'palette', '[': 'sidebar', '?': 'help', Esc: 'close' };
const LIST = { 'J, K': 'move', Enter: 'open', E: 'edit', F2: 'editNote', X: 'tick', Delete: 'remove' };

const rowsOf = (keys: Record<string, string>, t: TFunction): Shortcut[] =>
  Object.entries(keys).map(([caps, name]) => ({ keys: caps.split(', '), label: t(`shortcuts.${name}`) }));

export function shortcutGroups(user: Pick<User, 'role'> | null, t: TFunction) {
  const pages = navItems
    .filter(({ adminOnly }) => !adminOnly || user?.role === 'admin')
    .map(({ letter, labelKey }): Shortcut => ({ keys: ['G', letter.toUpperCase()], label: t(labelKey), then: true }));
  return [
    { name: 'everywhere', shortcuts: rowsOf(EVERYWHERE, t) },
    { name: 'pages', shortcuts: pages },
    { name: 'list', shortcuts: rowsOf(LIST, t) },
  ];
}
