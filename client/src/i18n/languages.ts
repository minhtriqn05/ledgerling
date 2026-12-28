import type { Preferences } from '../api/types.ts';

// The languages of the app. Each name is written in its own language, because that is how people look for it.
// code: the file name in src/locales and the value of <html lang>. short: what the small picker shows.
// intl: the locale for dates and numbers (Intl).
export type LanguageCode = NonNullable<Preferences['language']>;
interface Language {
  code: LanguageCode;
  short: string;
  name: string;
  intl: string;
}
export const LANGUAGES: Language[] = [
  { code: 'en', short: 'EN', name: 'English', intl: 'en-GB' },
  { code: 'vi', short: 'VI', name: 'Tiếng Việt', intl: 'vi-VN' },
  { code: 'fr', short: 'FR', name: 'Français', intl: 'fr-FR' },
  { code: 'de', short: 'DE', name: 'Deutsch', intl: 'de-DE' },
  { code: 'es', short: 'ES', name: 'Español', intl: 'es-ES' },
  { code: 'zh-CN', short: 'ZH', name: '中文（简体）', intl: 'zh-CN' },
  { code: 'ja', short: 'JA', name: '日本語', intl: 'ja-JP' },
  { code: 'ko', short: 'KO', name: '한국어', intl: 'ko-KR' },
];

export const DEFAULT_LANGUAGE = 'en';
export const LANGUAGE_STORAGE_KEY = 'ledgerling.language';

// The first language of the phone or the browser that the app has: ['nl-NL', 'vi-VN', 'en'] -> 'vi'. For somebody who has not chosen one.
// Two small scripts of the page run it before there is an app (scripts/firstFile.js, pagesInAdvance.js), so it uses nothing from around it.
export function languageOfDevice(wanted: readonly string[], codes: string[]) {
  const spoken = (code: string) => code.toLowerCase().split('-')[0];
  for (const language of wanted) {
    const found = codes.find((code) => spoken(code) === spoken(language));
    if (found) return found;
  }
  return undefined;
}
export const LANGUAGE_CODES: string[] = LANGUAGES.map(({ code }) => code);

// 'de' -> 'de-DE'. An unknown code falls back to the default language.
export function intlLocale(code: string) {
  const language = LANGUAGES.find((l) => l.code === code) ?? LANGUAGES.find((l) => l.code === DEFAULT_LANGUAGE);
  return language!.intl;
}
