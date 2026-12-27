import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';

// Reads the numbers of a finished run out of its logs and coverage reports, for docs/measured.json

const round = (value) => Math.round(value * 100) / 100;

function numberIn(log, pattern) {
  const found = stripVTControlCharacters(log).match(pattern)?.[1];
  if (!found) throw new Error(`the log has no ${pattern}`);
  return Number(found);
}

const optional = (log, pattern) => Number(stripVTControlCharacters(log).match(pattern)?.[1] ?? 0);
export const vitestPassed = (log) => numberIn(log, /^\s*Tests\s+(\d+) passed/m);
export const playwrightResult = (log) => ({ passed: numberIn(log, /^\s*(\d+) passed/m), skipped: optional(log, /^\s*(\d+) skipped/m) });

// The covered share of the lines of one folder, from the files of a coverage summary
export function linesOf(summary, folder) {
  const files = Object.entries(summary).filter(([path]) => path.replaceAll('\\', '/').includes(folder));
  const sum = (key) => files.reduce((total, [, { lines }]) => total + lines[key], 0);
  return round((100 * sum('covered')) / sum('total'));
}

export function measure(root, logs, day) {
  const coverage = (side) => JSON.parse(readFileSync(join(root, side, 'coverage/coverage-summary.json'), 'utf8'));
  const [server, client] = [coverage('server'), coverage('client')];
  return {
    date: day,
    node: process.versions.node,
    server: { tests: vitestPassed(logs['server npm run test:coverage']), lines: server.total.lines.pct, branches: server.total.branches.pct },
    client: {
      tests: vitestPassed(logs['client npm run test:coverage']),
      lines: client.total.lines.pct,
      utils: linesOf(client, '/src/utils/'),
      hooks: linesOf(client, '/src/hooks/'),
    },
    chrome: playwrightResult(logs['client npm run test:e2e:chromium']),
    smoke: playwrightResult(logs['client npm run test:e2e:smoke']),
    build: {
      firstLoadKb: numberIn(logs['client npm run size'], /First load: ([\d.]+) kB/),
      precache: numberIn(logs['client npm run build'], /precache\s+(\d+) entries/),
    },
  };
}
