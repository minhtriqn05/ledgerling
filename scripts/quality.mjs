// npm run quality
// The part of clean code a machine can check: copied code, import cycles, files, exports, packages, translations and CSS
// classes nothing uses, and files that grew too long. ESLint checks the rest in `npm run lint` (long functions, console.log,
// the rules of React hooks).
import { importCycles } from './lib/cycles.mjs';
import { copiedCode } from './lib/copies.mjs';
import { longFiles } from './lib/length.mjs';
import { readText, repoFiles, reportAndExit } from './lib/repo.mjs';
import { unusedCode } from './lib/knip.mjs';
import { unusedClasses } from './lib/unused-classes.mjs';
import { unusedKeys } from './lib/unused-keys.mjs';

const files = repoFiles();

reportAndExit([
  ['Copied code', copiedCode()],
  ['Import cycles', importCycles(files, readText)],
  ['Files, exports and packages nothing uses', unusedCode()],
  ['Translations nothing uses', unusedKeys(files, readText)],
  ['CSS classes nothing uses', unusedClasses(files, readText)],
  ['Files that are too long', longFiles(files, readText)],
]);
