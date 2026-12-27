import js from '@eslint/js';

// npm run lint in the root folder: the scripts that check the repository. server/ and client/ have their own rules.
// The scripts talk to the terminal, so console.log is what they are for.

// The globals the scripts use. Listed here because the "globals" package is not a dependency of the project.
const names = (list) => Object.fromEntries(list.map((name) => [name, 'readonly']));
const nodeGlobals = names([
  'process', 'console', 'URL', 'fetch', 'AbortSignal', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
]);
// npm run perf also has functions that run inside the page it measures
const pageGlobals = names([
  'window', 'document', 'localStorage', 'performance', 'getComputedStyle', 'requestAnimationFrame', 'NodeFilter',
  'MessageChannel', 'PerformanceObserver',
]);

export default [
  js.configs.recommended,
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: nodeGlobals },
    // A disable comment that is no longer needed is an error too
    linterOptions: { reportUnusedDisableDirectives: 'error' },
  },
  {
    files: ['scripts/perf.mjs', 'scripts/perf/**'],
    languageOptions: { globals: { ...nodeGlobals, ...pageGlobals } },
  },
  {
    files: ['scripts/**/*.mjs'],
    ignores: ['scripts/tests/**'],
    rules: { 'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }] },
  },
];
