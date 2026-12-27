import type { Preferences } from '../api/types.ts';
import type { IconName } from '../components/Icon.tsx';
import { forgetDrawn } from './compilerMemory.ts';

// The color theme. The person chooses 'light', 'dark' or 'system' (follow the device).
// What the CSS needs is the result: <html data-theme="light"> or <html data-theme="dark"> (see styles/tokens.css).
// The choice is kept in localStorage, so it can be applied before React loads (the script in index.html does the
// same steps with the same key), and it is also saved on the account (preferences.theme) to follow the person.
export const THEME_STORAGE_KEY = 'ledgerling.theme';
// What a person can choose, each with its icon
export type Theme = Preferences['theme'];
export type ResolvedTheme = 'light' | 'dark';
export const THEME_OPTIONS: { value: Theme; icon: IconName }[] = [
  { value: 'light', icon: 'sun' },
  { value: 'dark', icon: 'moon' },
  { value: 'system', icon: 'monitor' },
];
// Noir is the look of the app, so somebody who never chose a theme gets it, whatever the device says
const DEFAULT_THEME: Theme = 'dark';

export function isTheme(value: unknown): value is Theme {
  return THEME_OPTIONS.some((option) => option.value === value);
}

// The stored choice; the default when nothing (or something unknown) is stored or localStorage is not available.
export function getStoredTheme() {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(stored) ? stored : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function storeTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Private mode or blocked storage: the theme still works until the page is closed
  }
}

export function systemPrefersDark() {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-color-scheme: dark)')?.matches);
}

// 'light' | 'dark' | 'system' -> 'light' | 'dark'
export function resolveTheme(theme: Theme, systemDark: boolean): ResolvedTheme {
  if (theme === 'dark') return 'dark';
  if (theme === 'light') return 'light';
  return systemDark ? 'dark' : 'light';
}

// Puts the result on <html>. Returns it. The colors a chart has read before are other ones now (utils/cssVar.ts).
export function applyResolvedTheme(resolved: ResolvedTheme) {
  if (document.documentElement.getAttribute('data-theme') !== resolved) {
    document.documentElement.setAttribute('data-theme', resolved);
    forgetDrawn();
  }
  return resolved;
}
