import js from "@eslint/js";
import ts from "typescript-eslint";

// npm run lint. The recommended rules of ESLint for the tests, and those of typescript-eslint for src/, with the rules that
// find a promise nobody waits for. The API also has no function longer than a screen, and prints only through its log.
// A test may be as long as the story it tells.

// The Node.js globals the tests use. Listed here because the "globals" package is not a dependency of the project.
const nodeGlobals = Object.fromEntries(
  [
    "process", "console", "Buffer", "URL", "URLSearchParams", "AbortController", "fetch",
    "setTimeout", "clearTimeout", "setInterval", "clearInterval", "setImmediate", "queueMicrotask", "structuredClone", "performance",
  ].map((name) => [name, "readonly"])
);

export default ts.config(
  { ignores: ["coverage/", "node_modules/"] },
  { linterOptions: { reportUnusedDisableDirectives: "error" } },
  {
    files: ["**/*.js"],
    extends: [js.configs.recommended],
    languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: nodeGlobals },
    // Express knows an error handler by its 4 parameters, so an unused last parameter is named _next
    rules: { "no-unused-vars": ["error", { argsIgnorePattern: "^_" }] },
  },
  {
    files: ["src/**/*.ts"],
    extends: [js.configs.recommended, ts.configs.recommended],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      // The compiler knows better which names exist
      "no-undef": "off",
      // const { userId: _userId, ...rest }: a field that is left out on purpose
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", ignoreRestSiblings: true }],
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": ["error", { checksVoidReturn: false }],
      "@typescript-eslint/await-thenable": "error",
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      "max-lines-per-function": ["error", { max: 60, skipBlankLines: true, skipComments: true }],
      "no-console": "error",
    },
  },
  {
    // What somebody starts in a terminal answers there
    files: ["src/*.ts", "src/scripts/*.ts", "src/core/db/withDatabase.ts"],
    rules: { "no-console": "off" },
  }
);
