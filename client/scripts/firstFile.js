import { readFileSync } from 'node:fs';
import { DEFAULT_LANGUAGE, LANGUAGES, LANGUAGE_STORAGE_KEY, languageOfDevice } from '../src/i18n/languages.ts';

// When the very first file of the app does not arrive, there is no app yet that could say so: the page would stay empty for
// good. This small script in index.html loads the page again once, a second later. When that did not help either, it says so in
// the language of the app and offers a button. utils/codeReload.ts does the same for every file that comes later.
const TRIED_KEY = 'ledgerling.firstFileTried';
const WAIT_MS = 1000;

const localeOf = (code) => JSON.parse(readFileSync(new URL(`../src/locales/${code}.json`, import.meta.url), 'utf8'));
// No component asks for these two texts, so nothing else would notice that one is gone
function textsOf(locale) {
  return ['errorPage.notLoaded', 'errorPage.reload'].map((key) => {
    const text = key.split('.').reduce((part, name) => part[name], locale);
    if (!text) throw new Error(`The text ${key} is missing`);
    return text;
  });
}

// Runs in the browser as it stands here, so it uses nothing from around it
function watchFirstFile({ texts, usual, languageKey, triedKey, wait }, languageOf) {
  function read(storage, key) {
    try {
      return window[storage].getItem(key);
    } catch {
      return null;
    }
  }

  function sayIt() {
    const [text, button] = texts[read('localStorage', languageKey) || languageOf(navigator.languages, Object.keys(texts))] || texts[usual];
    const box = document.createElement('main');
    box.setAttribute('role', 'alert');
    box.style.cssText = 'max-width:24rem;margin:30vh auto 0;padding:1rem;font:1rem/1.5 system-ui,sans-serif;text-align:center';
    box.append(document.createElement('p'), document.createElement('button'));
    box.firstChild.textContent = text;
    box.lastChild.textContent = button;
    box.lastChild.style.cssText = 'min-height:44px;padding:0 1.25rem;font:inherit;cursor:pointer';
    box.lastChild.onclick = () => location.reload();
    document.getElementById('root').replaceChildren(box);
  }

  // A file that does not arrive tells only its own element, so this listens on the way down (true)
  window.addEventListener('error', ({ target }) => {
    if (target.localName !== 'script' || target.type !== 'module') return;
    if (read('sessionStorage', triedKey)) return sayIt();
    try {
      sessionStorage.setItem(triedKey, '1');
    } catch {
      return sayIt(); // nothing would stop a loop
    }
    setTimeout(() => location.reload(), wait);
  }, true);
  // It arrived: the next failure gets its second try again
  window.addEventListener('load', () => {
    if (document.getElementById('root').childElementCount > 0) sessionStorage.removeItem(triedKey);
  });
}

export function firstFile() {
  return {
    name: 'ledgerling-first-file',
    transformIndexHtml() {
      const texts = Object.fromEntries(LANGUAGES.map(({ code }) => [code, textsOf(localeOf(code))]));
      const settings = { texts, usual: DEFAULT_LANGUAGE, languageKey: LANGUAGE_STORAGE_KEY, triedKey: TRIED_KEY, wait: WAIT_MS };
      // "<" would end the script when a text had "</script>" in it
      const children = `(${watchFirstFile})(${JSON.stringify(settings).replaceAll('<', '\\u003c')}, ${languageOfDevice})`;
      return [{ tag: 'script', children, injectTo: 'head-prepend' }];
    },
  };
}
