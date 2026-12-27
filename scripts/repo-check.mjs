// npm run repo:check
// Fails on what works on this computer and breaks on GitHub, and on what must never get there: imports with the wrong
// letter case or of a file git ignores, lock files without the Linux packages, mistakes in the workflow files, private data.
import { wrongImports } from './lib/imports.mjs';
import { missingLinuxPackages } from './lib/lockfile.mjs';
import { privateParts } from './lib/privacy.mjs';
import { isText, readJson, readText, repoFiles, reportAndExit } from './lib/repo.mjs';
import { parseWorkflow, workflowProblems } from './lib/workflow.mjs';

const files = repoFiles();
const lockFiles = files.filter((path) => path.endsWith('package-lock.json'));
const workflows = files.filter((path) => /^\.github\/workflows\/.*\.ya?ml$/.test(path));
const scriptsOf = (path) => readJson(path).scripts ?? {};

const workflowErrors = (path) => {
  try {
    return workflowProblems(parseWorkflow(readText(path)), scriptsOf);
  } catch (error) {
    return [error.message];
  }
};

reportAndExit([
  ['Imports', wrongImports(files, readText)],
  ['Lock files', lockFiles.flatMap((path) => missingLinuxPackages(readJson(path)).map((problem) => `${path}: ${problem}`))],
  ['Workflow files', workflows.flatMap((path) => workflowErrors(path).map((problem) => `${path}: ${problem}`))],
  [
    'Private data',
    // The authors of packages put their own addresses into the lock files. The value itself is not printed: everybody can
    // read the logs of the CI.
    files.filter((path) => isText(path) && !lockFiles.includes(path)).flatMap((path) => privateParts(readText(path)).map(({ line, kind }) => `${path}:${line}: ${kind}`)),
  ],
]);
