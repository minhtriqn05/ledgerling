import i18n, { type BackendModule, type LanguageDetectorModule, type ResourceLanguage } from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '../locales/en.json?part=shared';
import { forgetDrawn } from '../utils/compilerMemory.ts';
import { DEFAULT_LANGUAGE, LANGUAGE_CODES, LANGUAGES, LANGUAGE_STORAGE_KEY, languageOfDevice } from './languages.ts';

// i18next setup. In a component: const { t } = useTranslation(); outside React (helpers): import i18n and call i18n.t().
// The texts come in parts (scripts/localeParts.js): the shared ones in every language, those of the app, the landing page and the
// admin page only when somebody opens one of these (loadTexts, called by config/pages.ts). The shared part of English is in the
// main file of the build: it is the first language of every visitor and the fallback of the others. Everything else is a file
// of its own. The service worker keeps them all for offline use.
export type TextPart = 'app' | 'welcome' | 'admin';
type Files = Record<string, () => Promise<ResourceLanguage>>;
const files: Record<'shared' | TextPart, Files> = {
  shared: import.meta.glob<ResourceLanguage>('../locales/*.json', { import: 'default', query: '?part=shared' }),
  app: import.meta.glob<ResourceLanguage>('../locales/*.json', { import: 'default', query: '?part=app' }),
  welcome: import.meta.glob<ResourceLanguage>('../locales/*.json', { import: 'default', query: '?part=welcome' }),
  admin: import.meta.glob<ResourceLanguage>('../locales/*.json', { import: 'default', query: '?part=admin' }),
};
const fileOf = (code: string) => `../locales/${code}.json`;

// The parts somebody has opened. Every language that is loaded has all of them, so a change of language never misses a word.
const opened = new Set<TextPart>();

async function textsOf(file: string) {
  const parts: ('shared' | TextPart)[] = ['shared', ...opened];
  const texts = await Promise.all(parts.map((part) => files[part][file]!()));
  // A part that was opened while these were on their way
  for (const part of opened) if (!parts.includes(part)) texts.push(await files[part][file]!());
  return Object.assign({}, ...texts) as ResourceLanguage;
}

export const languageBackend: BackendModule & { has: (code: string) => boolean } = {
  type: 'backend',
  init() {},
  has: (code) => fileOf(code) in files.shared,
  read(language, namespace, callback) {
    const file = fileOf(language);
    if (!(file in files.shared)) {
      callback(new Error(`No translation for "${language}"`), null);
      return;
    }
    textsOf(file).then(
      (texts) => callback(null, texts),
      (error: Error) => callback(error, null)
    );
  },
};

const loading = new Map<TextPart, Promise<unknown>>();

// Downloads a part in every language that is already there, before the page that needs it is drawn. A part that could not be
// downloaded is asked for again the next time.
export function loadTexts(part: TextPart) {
  if (!loading.has(part)) {
    opened.add(part);
    const languages = LANGUAGES.filter(({ code }) => i18n.hasResourceBundle(code, 'translation'));
    const loads = languages.map(async ({ code }) => {
      const texts = await files[part][fileOf(code)]!();
      i18n.addResourceBundle(code, 'translation', texts, true, true);
    });
    const all = Promise.all(loads);
    loading.set(part, all);
    all.catch(() => loading.delete(part));
  }
  return loading.get(part)!;
}

// The choice is kept on this device. Before there is one, the app speaks the language of the phone, or English when it has not got
// that. Without localStorage (blocked storage) a choice lasts until the page is closed.
export const languageChoice: LanguageDetectorModule = {
  type: 'languageDetector',
  init() {},
  detect() {
    let chosen: string | null = null;
    try {
      chosen = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    } catch {
      // Nobody can have chosen one
    }
    return chosen ?? languageOfDevice(navigator.languages, LANGUAGE_CODES);
  },
  cacheUserLanguage(language) {
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Nothing to do: see above
    }
  },
};

void i18n
  .use(languageChoice)
  .use(languageBackend)
  .use(initReactI18next)
  .init({
    resources: { en: { translation: en } },
    // English comes with the code, the backend loads the others
    partialBundledLanguages: true,
    supportedLngs: LANGUAGE_CODES,
    fallbackLng: DEFAULT_LANGUAGE,
    load: 'currentOnly', // 'zh-CN' stays 'zh-CN' and is not looked up as 'zh'
    initAsync: false, // English is bundled, so the first render already has it
    interpolation: { escapeValue: false }, // React already escapes what it renders
  });

// The language saved on this device, ready to show: main.tsx waits for it before the first render, so a person who chose
// Deutsch never sees the app flash in English while the file of Deutsch is on its way
export function loadSavedLanguage() {
  return i18n.changeLanguage(i18n.language).catch(() => {});
}

// <html lang> follows the language: screen readers, the browser and the CSS font choice (:lang) read it.
function syncHtmlLang(language: string) {
  document.documentElement.lang = language;
}
syncHtmlLang(i18n.resolvedLanguage ?? DEFAULT_LANGUAGE);
i18n.on('languageChanged', syncHtmlLang);
// Amounts and dates are written another way now (utils/format.ts, utils/vnDate.ts)
i18n.on('languageChanged', forgetDrawn);

// Another tab of the browser chose a language: this one follows
window.addEventListener('storage', ({ key, newValue }) => {
  if (key === LANGUAGE_STORAGE_KEY && newValue && newValue !== i18n.language) void i18n.changeLanguage(newValue);
});

export default i18n;
