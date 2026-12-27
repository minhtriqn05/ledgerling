import type { IconName } from '../components/Icon.tsx';

// The main navigation. To add a page to the menu, add one line here (and its <Route> in App.tsx).
// labelKey is the translation key of its text, icon a name from components/Icon.tsx.
// group: the block of the menu it belongs to (nav.groups.<group>). letter: opens the page after G. The letters that a page uses
// alone (N J K E X) are not among them.
export type NavGroup = 'daily' | 'money' | 'plans' | 'insight' | 'account';

export interface NavItem {
  labelKey: string;
  path: string;
  icon: IconName;
  group: NavGroup;
  letter: string;
  adminOnly?: boolean;
}

export const navItems: NavItem[] = [
  { labelKey: 'nav.dashboard', path: '/', letter: 'd', icon: 'dashboard', group: 'daily' },
  { labelKey: 'nav.transactions', path: '/transactions', letter: 't', icon: 'transactions', group: 'daily' },
  { labelKey: 'nav.wallets', path: '/wallets', letter: 'w', icon: 'wallet', group: 'money' },
  // Savings goals ("Tiết kiệm"). The page lived at /goals before; App.tsx sends that address here.
  { labelKey: 'nav.goals', path: '/savings', letter: 's', icon: 'piggyBank', group: 'money' },
  { labelKey: 'nav.debts', path: '/debts', letter: 'o', icon: 'debt', group: 'money' },
  { labelKey: 'nav.budgets', path: '/budgets', letter: 'b', icon: 'gauge', group: 'plans' },
  { labelKey: 'nav.recurring', path: '/recurring', letter: 'a', icon: 'repeat', group: 'plans' },
  { labelKey: 'nav.reports', path: '/reports', letter: 'r', icon: 'reports', group: 'insight' },
  { labelKey: 'nav.categories', path: '/categories', letter: 'c', icon: 'categories', group: 'account' },
  { labelKey: 'nav.notifications', path: '/notifications', letter: 'i', icon: 'bell', group: 'account' },
  { labelKey: 'nav.settings', path: '/settings', letter: 'p', icon: 'settings', group: 'account' },
  // adminOnly: the menu shows it only to an account with role 'admin' (the route itself is guarded by AdminRoute)
  { labelKey: 'nav.admin', path: '/admin', letter: 'm', icon: 'shield', adminOnly: true, group: 'account' },
];

// The groups that can be folded, from the things of every day to the ones of now and then. The pages about the account
// stand below them and always show.
export const foldableGroups: NavGroup[] = ['daily', 'money', 'plans', 'insight'];

// The open page, or a page below it (/admin/users belongs to /admin). "/" is only itself.
export function isOpenPage(path: string, pathname: string) {
  return pathname === path || (path !== '/' && pathname.startsWith(`${path}/`));
}
