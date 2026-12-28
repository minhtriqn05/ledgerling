import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import ts from 'typescript-eslint';

// npm run lint. The recommended rules of ESLint for the React app (src/), its tests, the Playwright tests (e2e/),
// the scripts and the config files, and those of typescript-eslint for its TypeScript. JSX is parsed by ESLint itself (ESLint 10 counts a component used in JSX as used).
// The app also follows the rules of React hooks and those of the React Compiler (vite.config.js). The compiler leaves a
// component as it is, without a word, when it breaks one or uses something the compiler does not know yet: here that is an
// error too. It prints nothing to the console, and has no function (or component) longer than a screen. A test may be as long
// as the story it tells.

const names = (list) => Object.fromEntries(list.map((name) => [name, 'readonly']));

// What the browser gives a page. Listed here because the "globals" package is not a dependency of the project.
const browserGlobals = names([
  'window', 'document', 'navigator', 'location', 'history', 'localStorage', 'sessionStorage', 'console', 'fetch',
  'URL', 'URLSearchParams', 'Blob', 'File', 'FileReader', 'FormData', 'Image', 'ImageData', 'Event', 'CustomEvent',
  'KeyboardEvent', 'MouseEvent', 'StorageEvent', 'Element', 'HTMLElement', 'HTMLInputElement', 'HTMLDialogElement', 'Node', 'Storage',
  'Response', 'DOMException', 'DOMParser',
  'DOMRect', 'DOMMatrix', 'WebGL2RenderingContext', 'getComputedStyle',
  'requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
  'queueMicrotask', 'structuredClone', 'matchMedia', 'performance', 'crypto', 'caches', 'AbortController',
  'ResizeObserver', 'IntersectionObserver', 'MutationObserver', 'PerformanceObserver', 'OffscreenCanvas', 'createImageBitmap',
  'TextEncoder', 'TextDecoder', 'atob', 'btoa', 'screen', 'scrollTo', 'innerWidth', 'innerHeight',
]);
// What Node.js gives the scripts, the config files and the Playwright tests
const nodeGlobals = names(['process', 'console', 'Buffer', 'URL', 'AbortSignal', 'setTimeout', 'clearTimeout']);

export default ts.config(
  { ignores: ['dist/', 'dist-e2e/', 'coverage/', 'playwright-report/', 'test-results/', 'dev-dist/', 'node_modules/'] },
  {
    files: ['**/*.{js,jsx,mjs}'],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: browserGlobals,
    },
  },
  // A disable comment that is no longer needed is an error too
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ts.configs.recommended],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      // The compiler knows better which names exist
      'no-undef': 'off',
      // const { saving, ...rest }: a field that is left out on purpose
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', ignoreRestSiblings: true }],
      // "!" says that something is there for a reason that the code around it explains
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/await-thenable': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
    },
  },
  {
    files: ['src/**'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'no-console': ['error', { allow: ['error'] }],
    },
  },
  {
    files: ['src/**'],
    ignores: ['**/*.test.{js,jsx}', 'src/test/**'],
    rules: {
      ...reactHooks.configs.flat['recommended-latest'].rules,
      'react-hooks/todo': 'error',
      'react-hooks/invariant': 'error',
      'react-hooks/syntax': 'error',
    },
  },
  {
    files: ['src/**', 'scripts/**'],
    ignores: ['**/*.test.{js,jsx}', 'src/test/**'],
    rules: { 'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }] },
  },
  {
    files: ['e2e/**', 'scripts/**', 'api/**', '*.config.js'],
    languageOptions: { globals: { ...browserGlobals, ...nodeGlobals } },
  }
);
