import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n, { languageBackend, languageChoice } from './index.ts';
import { LANGUAGES, LANGUAGE_STORAGE_KEY } from './languages.ts';

// English is in the main file of the build; every other language is its own file, downloaded the first time it is used.

describe('loading a language on demand', () => {
  it('reads the file of a language, with the same keys as English', async () => {
    const korean = await new Promise((resolve, reject) =>
      languageBackend.read('ko', 'translation', (err, data) => (err ? reject(err) : resolve(data)))
    );
    expect(Object.keys(korean)).toEqual(Object.keys(i18n.getResourceBundle('en', 'translation')));
    expect(korean.nav.dashboard).not.toBe(i18n.getResourceBundle('en', 'translation').nav.dashboard);
  });

  it('answers an error for a language the app does not have', async () => {
    const error = await new Promise((resolve) => languageBackend.read('xx', 'translation', (err) => resolve(err)));
    expect(error).toBeInstanceOf(Error);
  });

  it('has a file for every language of the picker', () => {
    expect(LANGUAGES.map((language) => languageBackend.has(language.code))).toEqual(LANGUAGES.map(() => true));
  });

  it('switches to a language once its file is there', async () => {
    await i18n.changeLanguage('ja');
    expect(i18n.resolvedLanguage).toBe('ja');
    expect(i18n.t('nav.dashboard')).toBe(i18n.getResourceBundle('ja', 'translation').nav.dashboard);
    expect(document.documentElement.lang).toBe('ja');
    await i18n.changeLanguage('en');
  });
});

describe('the language chosen on this device', () => {
  afterEach(async () => {
    vi.unstubAllGlobals();
    await i18n.changeLanguage('en');
    localStorage.clear();
  });

  it('is kept as soon as it is chosen, for the next visit', async () => {
    await i18n.changeLanguage('ko');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('ko');
    expect(languageChoice.detect()).toBe('ko');
  });

  it('is that of the phone on a first visit, the first one the app has, and English when it has none of them', () => {
    localStorage.clear();
    const phoneSpeaks = (...languages) => vi.stubGlobal('navigator', { languages });
    phoneSpeaks('fr-FR', 'en-US');
    expect(languageChoice.detect()).toBe('fr');
    phoneSpeaks('nl-NL', 'zh-TW', 'vi-VN');
    expect(languageChoice.detect()).toBe('zh-CN');
    phoneSpeaks('nl-NL', 'pl');
    expect(languageChoice.detect()).toBeUndefined();
    phoneSpeaks('fr-FR');
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'ko');
    expect(languageChoice.detect()).toBe('ko');
  });

  it('is English when a language is stored that the app does not have', async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'xx');
    await i18n.changeLanguage();
    expect(i18n.resolvedLanguage).toBe('en');
  });

  it('lasts until the page is closed where the storage is blocked', async () => {
    const blocked = () => {
      throw new Error('blocked');
    };
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked, clear: () => {} });
    vi.stubGlobal('navigator', { languages: ['nl'] });
    expect(languageChoice.detect()).toBeUndefined();
    await i18n.changeLanguage('de');
    expect(i18n.t('nav.dashboard')).toBe(i18n.getResourceBundle('de', 'translation').nav.dashboard);
  });
});
