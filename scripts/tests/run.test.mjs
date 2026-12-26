import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { ROOT, inRepo } from '../lib/repo.mjs';
import { isTaken, runStep } from '../lib/run.mjs';

const node = (args, options) => spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', timeout: 60000, ...options });

describe('a step of ci:local', () => {
  const folder = mkdtempSync(join(tmpdir(), 'steps-'));
  const step = (run, minutes = 1) => runStep({ run, minutes, cwd: ROOT, env: process.env, log: join(folder, 'step.log') });

  it('is green or red like its command, and one that hangs is stopped', async () => {
    assert.equal((await step('node --version')).ok, true);
    assert.equal((await step('node -e "process.exit(3)"')).reason, 'exit code 3');
    const { ok, reason } = await step('node -e "setInterval(String, 1000)"', 0.02);
    assert.equal(ok, false);
    assert.match(reason, /^stopped after/);
    rmSync(folder, { recursive: true, maxRetries: 10, retryDelay: 200 });
  });

  it('is never left out in silence', () => {
    for (const [options, expected] of [
      [['--only=sever'], /No step to run for "sever"/],
      [['--quick', '--only=server, e2e'], /No step to run for "e2e"/],
      [['--quick', '--from=../elsewhere'], /cannot test another one/],
    ]) {
      const { status, stderr } = node(['scripts/ci-local.mjs', ...options]);
      assert.equal(status, 1);
      assert.match(stderr, expected);
    }
  });
});

describe('a port that is taken', () => {
  it('is seen before anything starts on it', async () => {
    const server = createServer().listen(0);
    await once(server, 'listening');
    const { port } = server.address();
    assert.equal(await isTaken(port), true);

    // The API of the browser tests keeps its database in a folder named after its port: another start leaves it alone
    const files = join(tmpdir(), `ledgerling-e2e-${port}`);
    mkdirSync(files, { recursive: true });
    writeFileSync(join(files, 'data'), '');
    const { status, stderr } = node(['src/e2e.js'], { cwd: inRepo('server'), env: { ...process.env, E2E_API_PORT: String(port) } });
    assert.equal(status, 1);
    assert.match(stderr, /EADDRINUSE/);
    assert.equal(existsSync(join(files, 'data')), true);
    rmSync(files, { recursive: true });

    server.close();
    await once(server, 'close');
    assert.equal(await isTaken(port), false);
  });
});
