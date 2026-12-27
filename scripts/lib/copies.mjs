import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runTool } from './tools.mjs';

// Code that stands in two places: a fix in one of them leaves the bug in the other. .jscpd.json says what is compared
// (the code and the styles; not the tests, whose steps may repeat). A little is allowed, because two things can look the
// same by accident.
const MOST_PERCENT = 1.5;

export function copiedCode() {
  const output = mkdtempSync(join(tmpdir(), 'ledgerling-copies-'));
  try {
    runTool('jscpd/run-jscpd.js', ['--config', '.jscpd.json', '--reporters', 'json', '--output', output]);
    const { statistics, duplicates } = JSON.parse(readFileSync(join(output, 'jscpd-report.json'), 'utf8'));
    const { percentage } = statistics.total;
    if (percentage <= MOST_PERCENT) return [];
    const place = ({ name, start }) => `${name.replaceAll('\\', '/')}:${start}`;
    const longest = duplicates.sort((a, b) => b.lines - a.lines).slice(0, 25);
    return [
      `${percentage.toFixed(2)}% of the lines are copies, at most ${MOST_PERCENT}%. The longest:`,
      ...longest.map(({ lines, firstFile, secondFile }) => `${lines} lines: ${place(firstFile)} and ${place(secondFile)}`),
    ];
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
}
