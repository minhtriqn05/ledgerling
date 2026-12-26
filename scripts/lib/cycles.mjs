import { importedFiles } from './imports.mjs';

// Files that import each other in a circle: which one runs first then depends on who asks, and none of them can be
// understood, tested or moved alone. Gives one line per circle: "a.js -> b.js -> a.js".
export function importCycles(files, read) {
  const imports = importedFiles(files, read);
  const done = new Set();
  const path = [];
  const cycles = [];

  function visit(file) {
    const start = path.indexOf(file);
    if (start >= 0) cycles.push([...path.slice(start), file].join(' -> '));
    if (start >= 0 || done.has(file)) return;
    path.push(file);
    for (const next of imports.get(file) ?? []) visit(next);
    path.pop();
    done.add(file);
  }

  for (const file of imports.keys()) visit(file);
  return cycles;
}
