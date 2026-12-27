import { commandsOf } from './workflow.mjs';

// The steps of .github/workflows/ci.yml that `npm run ci:local` runs, in the same order.
// tests/workflow.test.mjs compares this list with the workflow, so a step that is added to one of them only fails the tests.
//
// quick: also part of `npm run ci:local -- --quick`, which runs in the working folder and needs a few minutes.
// minutes: a step that takes longer hangs, and is stopped.

const ZONES = ['UTC', 'Asia/Ho_Chi_Minh'];
const inDates = ZONES.flatMap((zone) =>
  ['server', 'client'].map((folder) => ({ job: 'dates', folder, run: 'npm run test:dates', env: { TZ: zone }, label: `${folder} tests on special days, ${zone}`, minutes: 30 }))
);

export const STEPS = [
  { job: 'repo', folder: '.', run: 'npm run repo:check', label: 'repository: imports, lock files, workflows, private data', quick: true, minutes: 2 },
  { job: 'repo', folder: '.', run: 'npm run docs:check', label: 'documents say what the code says', quick: true, minutes: 2 },
  { job: 'repo', folder: '.', run: 'npm run lint', label: 'scripts lint', quick: true, minutes: 2 },
  { job: 'repo', folder: '.', run: 'npm run quality', label: 'clean code: copies, cycles, unused code, long files', quick: true, minutes: 5 },
  { job: 'repo', folder: '.', run: 'npm run test:scripts', label: 'tests of the scripts', quick: true, minutes: 5 },
  { job: 'server', folder: 'server', run: 'npm run lint', label: 'server lint', quick: true, minutes: 5 },
  { job: 'server', folder: 'server', run: 'npm run typecheck', label: 'server types', quick: true, minutes: 3 },
  { job: 'server', folder: 'server', run: 'npm run test:coverage', label: 'server tests with coverage', quick: true, minutes: 15 },
  { job: 'client', folder: 'client', run: 'npm run lint', label: 'client lint', quick: true, minutes: 5 },
  { job: 'client', folder: 'client', run: 'npm run typecheck', label: 'client types', quick: true, minutes: 5 },
  { job: 'client', folder: 'client', run: 'npm run i18n:check', label: 'translations', quick: true, minutes: 2 },
  { job: 'client', folder: 'client', run: 'npm run test:coverage', label: 'client tests with coverage', quick: true, minutes: 15 },
  { job: 'client', folder: 'client', run: 'npm run build', label: 'client build', quick: true, minutes: 5 },
  { job: 'client', folder: 'client', run: 'npm run size', label: 'size of the first load', quick: true, minutes: 1 },
  ...inDates,
  { job: 'e2e', folder: 'client', run: 'npm run test:e2e:chromium', label: 'browser tests: Chrome, desktop and phone', minutes: 75 },
  { job: 'e2e', folder: 'client', run: 'npm run test:e2e:smoke', label: 'browser tests: Firefox and iPhone Safari', minutes: 30 },
];

// Steps of the workflow with nothing to do on this computer: installing browsers and Linux packages, an audit that can
// only warn, and the job that collects the results of the others
const ONLY_ON_GITHUB = [/playwright install/, /^npm audit/, /\$RESULTS/];
const line = ({ job, folder, run, env, unless }) => [job, folder, run, env?.TZ, unless].filter(Boolean).join(' · ');

// "npm run x -- --shard=2/4" → ["npm run x", "2/4"]
const SHARD = ' -- --shard=';

// The commands of the workflow written like the list above, without `npm ci` (the clean copy installs every folder once).
// The parts of the Chrome tests become one command, but only when all of them are there: a part that is missing or there
// twice would leave tests out on GitHub, and nobody would see it.
export function workflowSteps(workflow) {
  const kept = commandsOf(workflow).filter(({ run }) => run !== 'npm ci' && !ONLY_ON_GITHUB.some((pattern) => pattern.test(run)));
  const isWhole = (command) => {
    const parts = kept.map(({ run }) => run.split(SHARD)).filter(([name, part]) => name === command && part).map(([, part]) => part);
    return parts.every((_, index) => parts.includes(`${index + 1}/${parts.length}`));
  };
  const joined = (run) => (isWhole(run.split(SHARD)[0]) ? run.split(SHARD)[0] : run);
  return [...new Set(kept.map((step) => line({ ...step, run: joined(step.run) })))];
}

export const localSteps = () => STEPS.map(line);
