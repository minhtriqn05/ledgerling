import type { TFunction } from 'i18next';
import type { User } from '../api/types.ts';
import type { IconName } from '../components/Icon.tsx';
import { navItems } from '../config/navItems.ts';
import { settingsLabelKey, settingsPath, visibleSections } from '../config/settingsSections.ts';
import { toDateInput } from './vnDate.ts';

// The command palette (components/CommandPalette): what it can jump to, and how typing narrows the list.

// Lower case and without accents, so "giao dich" finds "Giao dịch" and "reglages" finds "Réglages"
export function normalizeText(text?: string | null) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

// The commands whose label holds every word that was typed; a label that starts with the text comes first. A command can
// have more words that find it (also). Without any text, all of them in their own order.
export interface Command {
  id: string;
  group: string;
  icon: IconName;
  label: string;
  also?: string;
  path?: string;
  run?: () => void;
}
export function filterCommands<Item extends Pick<Command, 'label' | 'also'>>(commands: Item[], query: string) {
  const wanted = normalizeText(query).trim();
  if (!wanted) return commands;
  const words = wanted.split(/\s+/);

  const found = commands.filter((command) => {
    const text = normalizeText(`${command.label} ${command.also ?? ''}`);
    return words.every((word) => text.includes(word));
  });
  const startsWith = (command: Item) => (normalizeText(command.label).startsWith(wanted) ? 0 : 1);
  return found.map((command, index) => ({ command, index })).sort((a, b) => startsWith(a.command) - startsWith(b.command) || a.index - b.index).map(({ command }) => command);
}

// Every page this person can open: the menu, then the sections of Settings. t: the translate function.
export function pageCommands(user: Pick<User, 'role' | 'isDemo'> | null, t: TFunction): Command[] {
  const pages = navItems
    .filter((item) => !item.adminOnly || user?.role === 'admin')
    .map((item) => ({ id: `page:${item.path}`, group: 'pages', icon: item.icon, label: t(item.labelKey), path: item.path }));
  const sections = visibleSections(user).map((section) => ({
    id: `settings:${section.id}`,
    group: 'pages',
    icon: section.icon,
    label: `${t('nav.settings')} › ${t(settingsLabelKey(section.id))}`,
    path: settingsPath(section.id),
  }));
  return [...pages, ...sections];
}

// The Transactions page, on the day of this transaction and filtered by its note, so it is the row that shows
export function transactionPath(transaction: { date: string; note?: string }) {
  const day = toDateInput(transaction.date);
  const params = new URLSearchParams({ from: day, to: day });
  if (transaction.note) params.set('q', transaction.note);
  return `/transactions?${params}`;
}
