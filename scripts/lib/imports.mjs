import { posix } from 'node:path';

// Imports whose file does not exist with exactly that name. Windows and macOS find "./button.jsx" when the file is
// Button.jsx; Linux, which builds and deploys the app, does not. A file .gitignore hides is missing there too.

const SOURCE = /\.(js|jsx|mjs|cjs|ts|tsx|css|html)$/;
// import x from './a'; export * from './a'; import('./a'); vi.mock('./a'); new URL('./a', import.meta.url); url(./a)
const PATTERNS = [
  /\b(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"\n]+)['"]/g,
  /\bvi\.(?:mock|importActual|doMock)\(\s*['"](\.{1,2}\/[^'"\n]+)['"]/g,
  /\bnew URL\(\s*['"](\.{1,2}\/[^'"\n]+)['"]\s*,\s*import\.meta\.url/g,
  /\burl\(\s*['"]?(\.{1,2}\/[^'")\s]+)['"]?\s*\)/g,
  /\bcomposes:[^;]*\bfrom\s+['"](\.{1,2}\/[^'"\n]+)['"]/g,
];
// import.meta.glob('../assets/*.svg'), alone or in a list, with ! for what is left out: the folder before the first *
const GLOB = /\bimport\.meta\.glob\(([^)]*)\)/g;
const GLOB_FOLDER = /['"]!?(\.{1,2}\/[^'"*]*)\/[^'"/]*\*[^'"]*['"]/g;
// <script src="/src/main.jsx">: a page of Vite counts from its own folder and from public/
const PAGE_LINK = /\s(?:src|href)="((?:\.{0,2}\/)(?!\/)[^"]+)"/g;
// An example in a comment is no import
const withoutComments = (text) => text.replace(/^\s*\/\*[\s\S]*?\*\//gm, '').replace(/^\s*\/\/.*$/gm, '');
const ENDINGS = ['', '.js', '.jsx', '.mjs', '.ts', '.tsx', '/index.js', '/index.jsx', '/index.ts', '/index.tsx'];

export function wrongImports(files, read) {
  const exact = new Set(files);
  const folders = new Set(files.flatMap((path) => path.split('/').slice(0, -1).map((_, i, parts) => parts.slice(0, i + 1).join('/'))));
  const byLowerCase = new Map([...folders, ...files].map((path) => [path.toLowerCase(), path]));
  // The names a target can have on the disk. new URL('./models/', import.meta.url) names a folder.
  const namesOf = (file, target) => {
    const bases = target.startsWith('/') ? [posix.dirname(file), posix.join(posix.dirname(file), 'public')] : [posix.dirname(file)];
    return bases.flatMap((base) => ENDINGS.map((ending) => posix.normalize(posix.join(base, target.split(/[?#]/)[0])).replace(/\/$/, '') + ending));
  };
  // '../../' can be the whole repository
  const isThere = (name) => name === '.' || exact.has(name) || folders.has(name);
  const targetsIn = (file, text) => [
    ...PATTERNS.flatMap((pattern) => [...text.matchAll(pattern)]),
    ...[...text.matchAll(GLOB)].flatMap(([, list]) => [...list.matchAll(GLOB_FOLDER)]),
    ...(file.endsWith('.html') ? text.matchAll(PAGE_LINK) : []),
  ];
  const problems = [];
  for (const file of files.filter((path) => SOURCE.test(path))) {
    for (const [, target] of targetsIn(file, withoutComments(read(file)))) {
      const names = namesOf(file, target);
      if (names.some(isThere)) continue;
      const other = names.map((name) => byLowerCase.get(name.toLowerCase())).find(Boolean);
      problems.push(other ? `${file}: "${target}" is written ${other} on the disk` : `${file}: "${target}" is not in the repository`);
    }
  }
  return problems;
}
