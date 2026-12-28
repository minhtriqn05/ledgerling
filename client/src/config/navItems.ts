import type { ObjectName } from '../components/GlassObject/objects.ts';
import type { IconName } from '../components/Icon.tsx';

// The pages of the app. To add one to the menus, add one line here (and its <Route> in App.tsx).
// labelKey is the translation key of its text, icon a name from components/Icon.tsx, object the glass thing that stands for it.
// place: 'bar' is always in reach, also in the bar of a phone; 'menu' only in the menu of a wide screen. More has the rest.
// letter: opens the page after G. The letters that a page uses alone (N J K E X) are not among them.
export interface NavItem {
  labelKey: string;
  path: string;
  icon: IconName;
  object: ObjectName;
  letter: string;
  place?: 'bar' | 'menu';
  adminOnly?: boolean;
}

export const navItems: NavItem[] = [
  { labelKey: 'nav.dashboard', path: '/', letter: 'd', icon: 'dashboard', object: 'coin', place: 'bar' },
  { labelKey: 'nav.transactions', path: '/transactions', letter: 't', icon: 'transactions', object: 'arrows', place: 'bar' },
  // The page lived at /goals before; App.tsx sends that address here.
  { labelKey: 'nav.goals', path: '/savings', letter: 's', icon: 'piggyBank', object: 'piggy', place: 'bar' },
  { labelKey: 'nav.debts', path: '/debts', letter: 'o', icon: 'debt', object: 'rings', place: 'menu' },
  { labelKey: 'nav.budgets', path: '/budgets', letter: 'b', icon: 'gauge', object: 'jar', place: 'menu' },
  { labelKey: 'nav.reports', path: '/reports', letter: 'r', icon: 'reports', object: 'bars', place: 'menu' },
  { labelKey: 'nav.wallets', path: '/wallets', letter: 'w', icon: 'wallet', object: 'wallet' },
  { labelKey: 'nav.recurring', path: '/recurring', letter: 'a', icon: 'repeat', object: 'loop' },
  { labelKey: 'nav.categories', path: '/categories', letter: 'c', icon: 'categories', object: 'tiles' },
  { labelKey: 'nav.notifications', path: '/notifications', letter: 'i', icon: 'bell', object: 'bell' },
  { labelKey: 'nav.settings', path: '/settings', letter: 'p', icon: 'settings', object: 'gear' },
  // adminOnly: only an account with role 'admin' sees it (the route itself is guarded by AdminRoute)
  { labelKey: 'nav.admin', path: '/admin', letter: 'm', icon: 'shield', object: 'shield', adminOnly: true },
];
