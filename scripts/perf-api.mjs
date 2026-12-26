// npm run perf:api: how quickly the API answers an account with 5,000 and one with 50,000 transactions (ten years of them),
// and how much memory it takes. On a database in memory; the times belong to this computer, so the CI never checks them.
//   --sizes=5000,50000   --times=200 (how often each question is asked)   --label=after
//   --from=<folder>  measures another copy of the project (an older one, with its packages installed)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';
import { createAccount } from './perf/account.mjs';
import { inRepo } from './lib/repo.mjs';
import { answers, isTaken, onStop, start, stopAll } from './lib/run.mjs';

const PORT = 4320;
const MEMORY_PORT = 4321;
const API = `http://localhost:${PORT}/api`;
const RESULTS = inRepo('study/perf');

const option = (name, fallback) => process.argv.find((part) => part.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const server = join(resolve(option('from', inRepo('.'))), 'server');
const sizes = option('sizes', '5000,50000').split(',').map(Number);
const times = Number(option('times', '200'));

const month = (back) => {
  const day = new Date(Date.now() + 7 * 60 * 60 * 1000);
  day.setUTCMonth(day.getUTCMonth() - back, 1);
  return day.toISOString().slice(0, 7);
};
// i: how often it was asked before. The questions differ, so no answer is one that was just worked out. most: at most this
// many milliseconds for 95 of 100 answers. few: a file with everything is only asked for a few times, one after the other.
const QUESTIONS = [
  { name: 'The list of a month', most: 50, path: (i) => `/transactions?month=${month(i % 12)}` },
  { name: 'The list, further down', most: 50, path: (i) => `/transactions?page=${1 + (i % 40)}&limit=50` },
  { name: 'A word in the notes', most: 50, path: (i) => `/transactions?q=${encodeURIComponent(`Line ${i}`)}` },
  { name: 'The Dashboard', most: 150, path: (i) => `/dashboard?month=${month(i % 12)}` },
  { name: 'The report of a year', path: () => `/reports/yearly?year=${month(0).slice(0, 4)}` },
  { name: 'Everything as a file', few: true, path: () => '/users/me/export' },
];
const MOST_MEMORY_MB = 300;

const at = (sorted, share) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
const round = (ms) => Math.round(ms * 10) / 10;

async function timesOf(task, atOnce = 1, asked = times) {
  const all = [];
  let next = 0;
  const one = async () => {
    while (next < asked) {
      const i = next;
      next += 1;
      const started = performance.now();
      const response = await task(i);
      await response.arrayBuffer();
      if (!response.ok) throw new Error(`${response.url}: ${response.status}`);
      all.push(performance.now() - started);
    }
  };
  await Promise.all(Array.from({ length: atOnce }, one));
  all.sort((a, b) => a - b);
  return { p50: round(at(all, 0.5)), p95: round(at(all, 0.95)) };
}

async function measure(size) {
  console.log(`An account with ${size.toLocaleString('en-US')} transactions ...`);
  const token = await createAccount(API, size);
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const ask = (path) => fetch(`${API}${path}`, { headers });
  const rows = [];
  for (const { name, most, few, path } of QUESTIONS) {
    const once = await timesOf((i) => ask(path(i)), 1, few ? 5 : times);
    rows.push({ name, most, ...once, together: few ? undefined : (await timesOf((i) => ask(path(i)), 10)).p95 });
  }
  const { data: categories } = await (await ask('/categories')).json();
  const { _id: categoryId } = categories.find(({ type }) => type === 'expense');
  const save = (i) => fetch(`${API}/transactions`, { method: 'POST', headers, body: JSON.stringify({ categoryId, amount: 1000 + i }) });
  rows.push({ name: 'Saving a transaction', ...(await timesOf(save)) });
  const memory = await (await fetch(`http://localhost:${MEMORY_PORT}`)).json();
  return { size, rows, memory };
}

const verdict = (value, most) => (most === undefined ? '' : value <= most ? 'yes' : 'NO');
const table = ({ size, rows, memory }) => [
  `### ${size.toLocaleString('en-US')} transactions`, '',
  '| Question | Half of the answers within | 95 of 100 within | Ten at once: 95 of 100 within | Target | Reached |',
  '|---|---|---|---|---|---|',
  ...rows.map(({ name, p50, p95, together, most }) => `| ${name} | ${p50} ms | ${p95} ms | ${together === undefined ? '' : `${together} ms`} | ${most ? `${most} ms` : ''} | ${verdict(p95, most)} |`),
  '', `Memory of the server: ${memory.most} MB at most (target: ${MOST_MEMORY_MB} MB, reached: ${verdict(memory.most, MOST_MEMORY_MB)}).`, '',
].join('\n');

for (const port of [PORT, MEMORY_PORT]) if (await isTaken(port)) throw new Error(`Another program uses port ${port}`);
onStop(() => process.exit(0));
const entry = ['src/e2e.ts', 'src/e2e.js'].find((file) => existsSync(join(server, file)));
const env = { ...process.env, E2E_API_PORT: String(PORT), MEMORY_PORT: String(MEMORY_PORT) };
const preload = pathToFileURL(inRepo('scripts/perf/memory.mjs')).href;
// The memory limits of `npm start`: without them Node.js puts off cleaning up and looks twice as big as it is
const flags = JSON.parse(readFileSync(join(server, 'package.json'), 'utf8')).scripts.start.match(/--max-\S+/g)?.join(' ') ?? '';
start(`node ${flags} --import "${preload}" ${entry}`, { cwd: server, env, stdio: ['ignore', 'ignore', 'inherit'] }, (code) => {
  console.error(`The API ended with code ${code}`);
  process.exit(1);
});

let results;
try {
  await answers(`${API}/health`, 300);
  results = [];
  for (const size of sizes) results.push(await measure(size));
} finally {
  await stopAll();
}
mkdirSync(RESULTS, { recursive: true });
const file = join(RESULTS, `${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}-api-${option('label', 'run')}.md`);
writeFileSync(file, `${results.map(table).join('\n')}\n`);
console.log(`\n${results.map(table).join('\n')}\n${file}`);
process.exit(0);
