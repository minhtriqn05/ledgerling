// npm run perf: how fast the app feels, measured in a real browser with an account of 5,000 transactions. The API runs on
// a database in memory, behind a gate that can make it slow or silent. The times belong to this computer, so they are
// compared with an earlier run on the same one and never checked by the CI.
//   --screens=desktop,phone   --runs=5   --label=before   --keep-build   --only=open,save (some of the steps)
//   --from=<folder>  measures another copy of the project (an older one, with its packages installed)
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { measure } from './perf/actions.mjs';
import { createAccount } from './perf/account.mjs';
import { openGate } from './perf/api.mjs';
import { toTable } from './perf/goals.mjs';
import { openBrake } from './perf/slower.mjs';
import { watchPage } from './perf/watch.mjs';
import { inRepo } from './lib/repo.mjs';
import { isTaken, onStop, start, stopAll } from './lib/run.mjs';

const { chromium } = createRequire(inRepo('client/package.json'))('@playwright/test');

const API_PORT = 4310;
const GATE_PORT = 4300;
const APP_PORT = 5374;
const APP = `http://localhost:${APP_PORT}`;
const API = `http://localhost:${API_PORT}`;
const DIST = '--outDir dist-e2e/perf';
const RESULTS = inRepo('study/perf');
const SCREENS = {
  desktop: { options: { viewport: { width: 1440, height: 900 } }, slower: 1 },
  phone: { options: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, slower: 4 },
};

const option = (name, fallback) => process.argv.find((part) => part.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const project = resolve(option('from', inRepo('.')));
const runs = Number(option('runs', '5'));
const screens = option('screens', 'desktop,phone').split(',');
const only = option('only', '').split(',').filter(Boolean);
const env = { ...process.env, E2E_API_PORT: String(API_PORT), E2E_APP_PORT: String(APP_PORT), VITE_API_URL: `http://localhost:${GATE_PORT}/api` };

async function answers(url, seconds) {
  for (let left = seconds; left > 0; left -= 1) {
    if (await fetch(url).then((response) => response.ok, () => false)) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`${url} does not answer after ${seconds} seconds`);
}

const ended = (run) => (code) => {
  console.error(`"${run}" ended with code ${code}`);
  process.exit(1);
};

async function onScreen(browser, name, { gate, token }) {
  const { options, slower } = SCREENS[name];
  const context = await browser.newContext({ ...options, locale: 'en-US', timezoneId: 'Asia/Ho_Chi_Minh' });
  await context.addInitScript(watchPage);
  await context.addInitScript((saved) => {
    localStorage.setItem('token', saved);
    localStorage.setItem('ledgerling.tourSeen', '1');
  }, token);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  const brake = await openBrake(context, slower);
  const commands = () => fetch(`${API}/e2e/commands`).then((response) => (response.ok ? response.json() : null), () => null);
  const log = (what) => console.log(`${new Date().toLocaleTimeString('en-GB')}  ${name}: ${what}`);
  try {
    return await measure({ page, cdp, gate, commands, app: APP, phone: name === 'phone', runs, only, log, brake });
  } catch (error) {
    await page.screenshot({ path: join(RESULTS, 'failed.png'), timeout: 5000 }).catch(() => {});
    throw error;
  }
}

for (const port of [API_PORT, GATE_PORT, APP_PORT]) {
  if (await isTaken(port)) throw new Error(`Another program uses port ${port}`);
}
onStop(() => process.exit(0));
mkdirSync(RESULTS, { recursive: true });

if (!process.argv.includes('--keep-build')) {
  console.log('Building the app ...');
  const build = spawnSync(`npm run --silent build -- ${DIST} --logLevel error`, { cwd: join(project, 'client'), env, shell: true, stdio: 'inherit' });
  if (build.status !== 0) process.exit(1);
}
start('npm run start:e2e', { cwd: join(project, 'server'), env, stdio: ['ignore', 'ignore', 'inherit'] }, ended('npm run start:e2e'));
start(`npm run preview -- ${DIST} --port ${APP_PORT} --strictPort`, { cwd: join(project, 'client'), env, stdio: ['ignore', 'ignore', 'inherit'] }, ended('npm run preview'));
await Promise.all([answers(`${API}/api/health`, 300), answers(APP, 60)]);

const gate = await openGate({ port: GATE_PORT, apiPort: API_PORT });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11'] });
const results = {};
try {
  console.log('Making the account ...');
  const token = await createAccount(`${API}/api`);
  for (const name of screens) {
    results[name] = await onScreen(browser, name, { gate, token });
    await Promise.all(browser.contexts().map((context) => context.close()));
  }
} catch (error) {
  // A browser that crashed never answers again, so it is not asked to close: it ends together with this program
  console.error(error);
  await stopAll();
  process.exit(1);
}
await browser.close();
gate.close();
await stopAll();

const file = join(RESULTS, `${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}-${option('label', 'run')}`);
writeFileSync(`${file}.json`, `${JSON.stringify(results, null, 2)}\n`);
writeFileSync(`${file}.md`, `${toTable(results)}\n`);
console.log(`\n${toTable(results)}\n\nAll numbers: ${file}.json`);
process.exit(0);
