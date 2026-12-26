// npm run demo: the whole of Ledgerling on this computer, with sample data and nothing to set up. The API runs with a
// MongoDB in memory (server/src/e2e.js), so there is no account to make, no .env to fill in and nothing to clean up.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { inRepo } from './lib/repo.mjs';
import { isTaken, onStop, start, stopAll } from './lib/run.mjs';

const API_PORT = process.env.E2E_API_PORT ?? '4100';
const APP_PORT = process.env.E2E_APP_PORT ?? '5174';
const API = `http://localhost:${API_PORT}/api`;
const APP = `http://localhost:${APP_PORT}`;
const DIST = `--outDir dist-e2e/${APP_PORT}`;
const env = { ...process.env, E2E_API_PORT: API_PORT, E2E_APP_PORT: APP_PORT, VITE_API_URL: API };

async function fail(problem) {
  console.error(problem);
  await stopAll();
  process.exit(1);
}

if (!['server', 'client'].every((folder) => existsSync(inRepo(`${folder}/node_modules`)))) await fail('The packages are not installed yet: npm run setup');
for (const port of [API_PORT, APP_PORT]) {
  if (await isTaken(port)) await fail(`Another program uses port ${port}. Stop it, or choose other ports with E2E_API_PORT and E2E_APP_PORT.`);
}
onStop(() => process.exit(0));

const serve = (run, folder) =>
  start(run, { cwd: inRepo(folder), env, stdio: ['ignore', 'ignore', 'inherit'] }, (code) => fail(`"${run}" ended with code ${code}`));

async function answers(url, seconds) {
  for (let left = seconds; left > 0; left -= 1) {
    if (await fetch(url).then((response) => response.ok, () => false)) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  await fail(`${url} does not answer after ${seconds} seconds`);
}

console.log('Building the app ...');
const build = spawnSync(`npm run --silent build -- ${DIST} --logLevel error`, { cwd: inRepo('client'), env, shell: true, stdio: 'inherit' });
if (build.status !== 0) process.exit(build.status ?? 1);

console.log('Starting the API with a database in memory (the first time it downloads MongoDB, which can take some minutes) ...');
serve('npm run start:e2e', 'server');
serve(`npm run preview -- ${DIST} --port ${APP_PORT} --strictPort`, 'client');
await Promise.all([answers(`${API}/health`, 300), answers(APP, 60)]);

console.log(`
Ledgerling runs on ${APP}
  - "Try the demo" opens an account with four months of sample data
  - the admin page: admin@e2e.test, password secret123
  - the API and its documentation: http://localhost:${API_PORT}/api-docs
Everything is forgotten when you stop it with Ctrl+C.`);
const open = { win32: 'start ""', darwin: 'open' }[process.platform] ?? 'xdg-open';
if (!process.argv.includes('--no-open')) spawn(`${open} ${APP}`, { shell: true, stdio: 'ignore' });
