// Runs before every unit test file.
// jest-dom adds matchers like toBeInTheDocument(); cleanup() removes what the last test rendered.
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { queryClient, setLive } from '../data/queryClient.ts';
import i18n, { loadTexts } from '../i18n/index.ts';
import { LANGUAGES } from '../i18n/languages.ts';

// The app downloads a language the first time it is used, and the texts of a page with the page. The tests switch languages
// and read the text at once, so everything is loaded before they start.
await Promise.all(['app', 'welcome', 'admin'].map(loadTexts));
await i18n.loadLanguages(LANGUAGES.map((language) => language.code));

// Unit tests run with prefers-reduced-motion: no enter or exit animations to wait for.
// (jsdom has no matchMedia of its own.)
window.matchMedia = (query) => ({
  matches: query.includes('reduce'),
  media: query,
  addEventListener: () => {},
  removeEventListener: () => {},
  addListener: () => {},
  removeListener: () => {},
});

// jsdom has no window that scrolls, and says so with an error
window.scrollTo = () => {};

// The answers of the API that one test left behind are not there in the next one (data/queryClient.ts), and no half filled form
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  queryClient.clear();
  setLive(false);
});

// jsdom knows the <dialog> element but cannot open or close it. This is the part of a browser's dialog that the app counts
// on: opening gives the focus to the first button inside, closing gives it back to what had it before.
const openedFrom = new WeakMap();
HTMLDialogElement.prototype.showModal = function showModal() {
  openedFrom.set(this, document.activeElement);
  this.open = true;
  this.querySelector('button, input, select, textarea, a[href]')?.focus();
};
HTMLDialogElement.prototype.close = function close() {
  this.open = false;
  openedFrom.get(this)?.focus();
};

// jsdom hides every [popover] but has no showPopover() to open one. The panels of Select and DatePicker are
// only rendered while open, so here they are simply shown.
const popoverStyle = document.createElement('style');
popoverStyle.textContent = '[popover] { display: block !important; }';
document.head.appendChild(popoverStyle);
