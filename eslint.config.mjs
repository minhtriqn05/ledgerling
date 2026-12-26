import js from '@eslint/js';

// npm run lint in the root folder: the scripts that check the repository. server/ and client/ have their own rules.
// The scripts talk to the terminal, so console.log is what they are for.

// The Node.js globals the scripts use. Listed here because the "globals" package is not a dependency of the project.
const nodeGlobals = Object.fromEntries(
  ['process', 'console', 'URL', 'fetch', 'AbortSignal', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'].map((name) => [name, 'readonly'])
);

export default [
  js.configs.recommended,
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: nodeGlobals },
    // A disable comment that is no longer needed is an error too
    linterOptions: { reportUnusedDisableDirectives: 'error' },
  },
  {
    files: ['scripts/**/*.mjs'],
    ignores: ['scripts/tests/**'],
    rules: { 'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }] },
  },
];
