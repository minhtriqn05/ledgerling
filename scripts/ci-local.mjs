// npm run ci:local                    every step of the CI, in a clean copy that holds only the files GitHub would see
// npm run ci:local -- --quick         lint, unit tests, build and checks in the working folder, without the browsers
// npm run ci:local -- --only=e2e      only the jobs of that name (with a comma between two)
// npm run ci:local -- --from=folder   the files of another folder, put aside before the work went on
// Green here means green on GitHub. The logs go to study/logs/, which git ignores.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { measure } from './lib/measure.mjs';
import { ROOT, filesOf, inRepo, repoFiles } from './lib/repo.mjs';
import { onStop, runStep } from './lib/run.mjs';
import { STEPS } from './lib/steps.mjs';

const option = (name) => process.argv.find((argument) => argument.startsWith(`--${name}=`))?.slice(name.length + 3);
const quick = process.argv.includes('--quick');
const source = resolve(option('from') ?? ROOT);
const only = option('only')?.split(',').map((name) => name.trim());
const chosen = STEPS.filter((step) => (!quick || step.quick) && (!only || only.includes(step.job)));

// A choice that leaves nothing to check must not end in "all green"
const jobs = (steps) => [...new Set(steps.map(({ job }) => job))];
const nothingToDo = only?.filter((name) => !jobs(chosen).includes(name)) ?? [];
if (nothingToDo.length || (quick && source !== ROOT)) {
  console.error(
    nothingToDo.length
      ? `No step to run for "${nothingToDo.join(', ')}". The jobs are ${jobs(STEPS).join(', ')}, with --quick ${jobs(STEPS.filter((step) => step.quick)).join(', ')}.`
      : '--quick runs in the working folder, where the packages are, so it cannot test another one (--from).'
  );
  process.exit(1);
}

// Local time, for the names of the logs and the day of the numbers
const now = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString();
const logs = inRepo(`study/logs/${now.slice(0, 19).replace('T', '_').replaceAll(':', '-')}${quick ? '-quick' : ''}`);
mkdirSync(logs, { recursive: true });

const folder = quick ? ROOT : mkdtempSync(join(process.env.CI_LOCAL_DIR ?? tmpdir(), 'ledgerling-ci-'));
const removeCopy = () => quick || rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
onStop(() => {
  removeCopy();
  process.exit(1);
});

const files = quick ? [] : source === ROOT ? repoFiles() : filesOf(source);
for (const path of files) {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  cpSync(join(source, path), join(folder, path));
}
// The copy is no git repository, so it brings the list of its files. Outside the copy, or the list would look like a new file.
const list = join(logs, 'files.txt');
if (!quick) writeFileSync(list, files.join('\n'));
const env = { ...process.env, CI: 'true', TZ: 'UTC', NO_COLOR: '1', FORCE_COLOR: undefined, ...(!quick && { REPO_FILES: list }) };

const results = [];
const texts = {};
async function run(step) {
  const log = join(logs, `${String(results.length + 1).padStart(2, '0')}-${step.label.replace(/[^\w]+/g, '-').toLowerCase()}.log`);
  const result = await runStep({ run: step.run, cwd: join(folder, step.folder), env: { ...env, ...step.env }, log, minutes: step.minutes });
  const text = readFileSync(log, 'utf8');
  texts[`${step.folder} ${step.run}`] = text;
  results.push({ ...step, ...result });
  console.log(`${result.ok ? 'GREEN' : 'RED  '} ${String(result.seconds).padStart(5)} s  ${step.label}${result.reason ? ` (${result.reason})` : ''}`);
  if (!result.ok) console.log(text.trimEnd().split('\n').slice(-25).map((line) => `          ${line}`).join('\n'), `\n          The whole log: ${log}`);
  return result.ok;
}

// The numbers of a green run belong into the documents: docs/measured.json takes them and keeps what this run does not
// measure. The working folder gets them for its next docs:sync. The documents of a folder that was put aside are finished
// here, because nobody goes on working in it.
async function writeNumbers() {
  const path = 'docs/measured.json';
  const measured = measure(folder, texts, now.slice(0, 10));
  for (const root of new Set([ROOT, folder])) {
    const old = JSON.parse(readFileSync(join(root, path), 'utf8'));
    writeFileSync(join(root, path), `${JSON.stringify({ ...old, ...measured }, null, 2)}\n`);
  }
  console.log('\ndocs/measured.json has the numbers of this run: npm run docs:sync writes them into the documents');
  if (source === ROOT) return;
  const isRight =
    (await run({ folder: '.', run: 'npm run docs:sync', label: 'numbers of this run in the documents', minutes: 2 })) &&
    (await run(STEPS.find((step) => step.run.endsWith('docs:check'))));
  if (isRight) for (const file of files.filter((name) => name === path || name.endsWith('.md'))) cpSync(join(folder, file), join(source, file));
}

const install = ['server', 'client'].map((side) => ({ folder: side, run: 'npm ci', label: `${side} packages`, minutes: 15 }));
const isGreen = () => results.every((result) => result.ok);
try {
  for (const step of [...(quick ? [] : install), ...chosen]) {
    // Without its packages no other step can run
    if (!(await run(step)) && step.run === 'npm ci') break;
  }
  if (!quick && !only && isGreen()) await writeNumbers();
} finally {
  removeCopy();
}

const minutes = Math.round(results.reduce((sum, { seconds }) => sum + seconds, 0) / 60);
const red = results.filter((result) => !result.ok);
console.log(red.length ? `\nRED: ${red.map(({ label }) => label).join('; ')}` : `\nAll ${results.length} steps are green (${minutes} minutes)`);
process.exit(red.length ? 1 : 0);
