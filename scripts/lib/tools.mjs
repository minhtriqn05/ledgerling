import { spawnSync } from 'node:child_process';
import { inRepo } from './repo.mjs';

// Runs a program of the root package.json (its path inside node_modules) and gives what it printed. A program that is not
// installed says how to get it, instead of a stack trace.
export function runTool(program, args) {
  const { stdout, stderr, error } = spawnSync(process.execPath, [inRepo(`node_modules/${program}`), ...args], {
    cwd: inRepo('.'),
    encoding: 'utf8',
    maxBuffer: 2 ** 26,
  });
  if (error || stderr.includes('Cannot find module')) throw new Error(`${program} did not start: npm ci in the root folder installs it\n${stderr}`);
  return stdout;
}
