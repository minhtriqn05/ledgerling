// npm run size (after npm run build)
// The JavaScript a first visit downloads: the scripts index.html names and everything they import at once, compressed like
// Vercel sends it. Pages and heavy libraries that load later do not count. Fails above the budget.
import { existsSync, readFileSync } from 'node:fs';
import { posix, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const BUDGET_KB = 200;
const DIST = resolve(import.meta.dirname, '../dist');

if (!existsSync(`${DIST}/index.html`)) {
  console.error('There is no build yet: npm run build');
  process.exit(1);
}

const sizes = new Map();
function add(file) {
  if (sizes.has(file)) return;
  const code = readFileSync(`${DIST}/${file}`);
  sizes.set(file, gzipSync(code, { level: 9 }).length / 1000);
  // import a from "./b.js", but not import("./page.js"), which waits until the page is opened
  for (const [, target] of code.toString().matchAll(/(?:^|[;}\s])(?:import|export)\s*(?:[^'"`()]*?from\s*)?["'](\.\/[^"']+\.js)["']/g)) {
    add(posix.join(posix.dirname(file), target));
  }
}

const page = readFileSync(`${DIST}/index.html`, 'utf8');
for (const [, file] of page.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)) add(file);

const total = [...sizes.values()].reduce((sum, size) => sum + size, 0);
for (const [file, size] of [...sizes].sort((a, b) => b[1] - a[1]).slice(0, 5)) console.log(`${size.toFixed(1).padStart(7)} kB  ${file}`);
console.log(`First load: ${total.toFixed(1)} kB in ${sizes.size} files (budget ${BUDGET_KB} kB)`);
if (!sizes.size || total > BUDGET_KB) {
  console.error('Above the budget: load what the first page does not need later (React.lazy, import())');
  process.exit(1);
}
