import { runTool } from './tools.mjs';

// Files nothing imports, exports nobody else uses, packages nobody needs or nobody listed. knip.json has the entry points,
// and what knip cannot see: ci-local.mjs loads steps.mjs from its clean copy, copies.mjs starts jscpd by its path.
export function unusedCode() {
  const { issues } = JSON.parse(runTool('knip/bin/knip.js', ['--no-progress', '--reporter', 'json']));
  return issues.flatMap(({ file, ...kinds }) =>
    Object.entries(kinds).flatMap(([kind, found]) => found.map(({ name, line }) => `${file}${line ? `:${line}` : ''}: ${kind}: ${name}`))
  );
}
