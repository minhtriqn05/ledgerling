import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { LATER } from './localeParts.js';

// Part of npm run i18n:check. The texts come in parts (localeParts.js), and a page that uses a word of a part it does not wait
// for shows "goals.title" instead of the title. So every page is followed through its imports, and may only use the parts
// that are there when it is drawn.
const SCREENS = [
  { start: 'main.tsx', parts: [] },
  { start: 'components/AuthLayout/AuthLayout.tsx', parts: [] },
  { start: 'pages/LoginPage.tsx', parts: [] },
  { start: 'pages/RegisterPage.tsx', parts: [] },
  { start: 'pages/NotFoundPage.tsx', parts: [] },
  { start: 'pages/WelcomePage.tsx', parts: ['welcome'] },
  { start: 'pages/StaticPage.tsx', parts: ['welcome'] },
  { start: 'components/AppLayout/AppLayout.tsx', parts: ['app'] },
  ...['Dashboard', 'Transactions', 'Categories', 'Budgets', 'Recurring', 'Goals', 'Wallets', 'Debts', 'Reports', 'Notifications', 'Settings'].map(
    (name) => ({ start: `pages/${name}Page.tsx`, parts: ['app'] })
  ),
  { start: 'pages/AdminPage.tsx', parts: ['app', 'admin'] },
  { start: 'pages/AdminUsersPage.tsx', parts: ['app', 'admin'] },
];
// These two only name the pages, each with its part. What they load later is a screen of the list above.
const NAMES_THE_PAGES = ['App.tsx', 'config/pages.ts'];

const partOf = Object.fromEntries(Object.entries(LATER).flatMap(([part, names]) => names.map((name) => [name, part])));
// 'goals.title' and `goals.${kind}`, wherever a key is written down
const KEY = new RegExp(`['"\`](${Object.keys(partOf).join('|')})\\.(?!js|ts)[\\w$]`, 'g');
const STATIC = /(?:^|\n)(?:import|export)\s(?!type\b)[^;]*?from\s+'(\.[^']+)'|(?:^|\n)import\s+'(\.[^']+)'/g;
const LATER_ON = /import\(\s*'(\.[^']+)'/g;

// Every file of our own that a screen brings along
function filesOf(start, read) {
  const found = new Set([start]);
  for (const file of found) {
    const source = read(file);
    const patterns = NAMES_THE_PAGES.includes(file) ? [STATIC] : [STATIC, LATER_ON];
    const paths = patterns.flatMap((pattern) => [...source.matchAll(pattern)].map((match) => match[1] ?? match[2]));
    for (const path of paths) if (/\.tsx?$/.test(path)) found.add(join(dirname(file), path).replaceAll('\\', '/'));
  }
  return found;
}

export function wrongParts(read, screens = SCREENS) {
  const problems = new Set();
  for (const { start, parts } of screens) {
    for (const file of filesOf(start, read)) {
      for (const [, name] of read(file).matchAll(KEY)) {
        if (!parts.includes(partOf[name])) problems.add(`${file}: uses "${name}.…", but ${start} does not load the part "${partOf[name]}"`);
      }
    }
  }
  return [...problems];
}

export function wrongPartsIn(folder) {
  const texts = new Map();
  const read = (file) => {
    if (!texts.has(file)) texts.set(file, existsSync(join(folder, file)) ? readFileSync(join(folder, file), 'utf8') : '');
    return texts.get(file);
  };
  return wrongParts(read).map((line) => `${relative('.', folder).replaceAll('\\', '/')}/${line}`);
}
