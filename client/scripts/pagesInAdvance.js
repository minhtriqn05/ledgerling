import { execFile } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import { build } from 'vite';
import { DEMO_WAITS_KEY } from '../src/context/demoWaits.ts';
import { LANGUAGE_CODES, LANGUAGE_STORAGE_KEY, languageOfDevice } from '../src/i18n/languages.ts';
import { localeParts } from './localeParts.js';
import { assetFileNames, assetsInlineLimit } from './pictureFiles.js';
import { reactPlugins } from './reactPlugins.js';

// The pages a visitor and a search engine can open without an account, the key of their title and the component they are made of
const PAGES = [
  { path: '/welcome', title: 'welcome.documentTitle', component: 'src/pages/WelcomePage.tsx' },
  { path: '/about', title: 'legal.about.title', component: 'src/pages/StaticPage.tsx' },
  { path: '/privacy', title: 'legal.privacy.title', component: 'src/pages/StaticPage.tsx' },
  { path: '/terms', title: 'legal.terms.title', component: 'src/pages/StaticPage.tsx' },
];
const CLIENT = resolve(import.meta.dirname, '..');
const DRAWER = resolve(CLIENT, 'node_modules/.ledgerling-pages'); // inside node_modules, where it finds the packages

// The pages are drawn in English for somebody without an account. Everybody else would see that for a moment: this runs before the
// first paint and takes it away. Somebody who asked for less motion sees the same words, but another page: React draws it anew.
// It also remembers a press on a button that comes before the code of that button (src/utils/earlyPress.ts). Once
// data-waiting is gone the buttons hear every press themselves.
const WHO_IS_IT = `<script>
      (function () {
        var root = document.getElementById('root');
        root.addEventListener('click', function (event) {
          var part = event.target.closest('[data-early]');
          if (part && root.hasAttribute('data-waiting')) window.pressedEarly = part.dataset.early;
        }, true);
        try {
          var language = localStorage.getItem('${LANGUAGE_STORAGE_KEY}') || (${languageOfDevice})(navigator.languages, ${JSON.stringify(LANGUAGE_CODES)});
          var isIn = localStorage.getItem('token') || sessionStorage.getItem('${DEMO_WAITS_KEY}');
          if (isIn || (language && language !== 'en')) root.textContent = '';
          else if (!matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        } catch (error) {
          root.textContent = '';
        }
        root.removeAttribute('data-drawn');
      })();
    </script>`;

// The styles a page needs, with those of everything it imports
function stylesOf(manifest, key, seen = new Set()) {
  if (seen.has(key)) return [];
  seen.add(key);
  const { css = [], imports = [] } = manifest[key];
  return [...new Set([...imports.flatMap((next) => stylesOf(manifest, next, seen)), ...css])];
}

const escaped = (words) => words.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

function fileOf({ path, component }, { title, html }, { empty, manifest, address }) {
  const name = `${escaped(title)} · Ledgerling`;
  const links = [
    ...stylesOf(manifest, component).filter((file) => !empty.includes(file)).map((file) => `<link rel="stylesheet" href="/${file}">`),
    `<link rel="modulepreload" crossorigin href="/${manifest[component].file}">`,
  ];
  const titled = (_, before) => `${before}${name}`;
  const changes = [
    [/(<title>)[^<]*/, titled],
    [/(<meta property="og:title" content=")[^"]*/, titled],
    [/(<meta name="twitter:title" content=")[^"]*/, titled],
    [`<link rel="canonical" href="${address}/"`, () => `<link rel="canonical" href="${address}${path}"`],
    [`<meta property="og:url" content="${address}/"`, () => `<meta property="og:url" content="${address}${path}"`],
    // Leads from / to here, so it has nothing to do in these files. A script in front of the words also makes Safari wait with the
    // first paint until all the code has arrived.
    [/(<body>)[^]*?(?=<div id="root">)/, '$1\n    '],
    ['</head>', () => `  ${links.join('\n    ')}\n  </head>`],
    ['<div id="root"></div>', () => `<div id="root" data-drawn data-waiting>${html}</div>\n    ${WHO_IS_IT}`],
  ];
  const page = changes.reduce((before, [part, change]) => {
    const changed = before.replace(part, change);
    if (changed === before) throw new Error(`index.html has no ${part}`);
    return changed;
  }, empty);
  // The page can be read without its code, so on a slow phone the first picture comes before it
  return page.replace(/<(link rel="modulepreload"|script type="module")/g, '<$1 fetchpriority="low"');
}

// The app looks for a window as soon as it is loaded, and the router reads the address in it. So every page is drawn in a process of
// its own, and the rest of the build never sees that window.
async function draw({ path, title }) {
  const args = [resolve(CLIENT, 'scripts/drawPage.mjs'), resolve(DRAWER, 'prerender.js'), path, title];
  const { stdout } = await promisify(execFile)(process.execPath, args, {
    env: { ...process.env, NODE_ENV: 'production' },
    maxBuffer: 2 ** 25,
  });
  return JSON.parse(stdout);
}

// React takes a drawn page over as it is, so a wrong address of a picture would stay wrong: better no build than one with holes
function checkFiles(page, html, outDir) {
  const missing = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(([, file]) => file).filter((file) => !existsSync(outDir + file));
  if (missing.length > 0) throw new Error(`${page} shows files that the build does not have: ${[...new Set(missing)].join(', ')}`);
}

// Writes the public pages as finished HTML next to index.html: a visitor reads them before any code has arrived, and a search
// engine finds text. Vercel has no browser while it builds, so React itself draws them (src/prerender.tsx).
export function pagesInAdvance({ mode, address, css }) {
  let outDir;
  return {
    name: 'ledgerling-pages-in-advance',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle: {
      order: 'pre',
      sequential: true,
      async handler() {
        await build({
          configFile: false,
          root: CLIENT,
          mode,
          css,
          logLevel: 'warn',
          publicDir: false,
          plugins: [localeParts(), ...reactPlugins()],
          build: { ssr: 'src/prerender.tsx', outDir: DRAWER, emptyOutDir: true, assetsInlineLimit, rolldownOptions: { output: { assetFileNames } } },
        });
        const drawn = await Promise.all(PAGES.map(draw));
        const files = {
          empty: readFileSync(`${outDir}/index.html`, 'utf8'),
          manifest: JSON.parse(readFileSync(`${outDir}/.vite/manifest.json`, 'utf8')),
          address,
        };
        PAGES.forEach((page, index) => {
          const html = fileOf(page, drawn[index], files);
          checkFiles(page.path, html, outDir);
          writeFileSync(`${outDir}${page.path}.html`, html);
        });
        rmSync(`${outDir}/.vite`, { recursive: true });
        rmSync(DRAWER, { recursive: true });
      },
    },
  };
}
