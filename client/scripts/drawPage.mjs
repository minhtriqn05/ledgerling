// Draws one public page as HTML and prints it with its title as JSON. Only pagesInAdvance.js runs it.
//   node scripts/drawPage.mjs <the built src/prerender.tsx> <the address of the page> <the key of its title>
import { pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const [, , program, path, title] = process.argv;
const { window } = new JSDOM('<!doctype html><html lang="en"><body><div id="root"></div></body></html>', {
  url: `https://ledgerling.invalid${path}`,
  pretendToBeVisual: true,
});
// A visitor with a mouse, no wish for less motion and nothing stored
window.matchMedia = (media) => ({ media, matches: false, addEventListener() {}, removeEventListener() {}, addListener() {} });
const NAMES = ['window', 'document', 'navigator', 'location', 'history', 'localStorage', 'sessionStorage', 'matchMedia', 'HTMLElement', 'Element'];
for (const name of NAMES) Object.defineProperty(globalThis, name, { value: window[name], configurable: true, writable: true });

const { draw } = await import(pathToFileURL(program).href);
process.stdout.write(JSON.stringify(await draw(title)), () => process.exit(0));
