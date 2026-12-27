import { spawn, spawnSync } from 'node:child_process';
import { closeSync, openSync } from 'node:fs';
import { connect } from 'node:net';

const windows = process.platform === 'win32';
const PATIENCE_MS = 10000;

const running = new Set();
let stopping = false;

// npm starts node, node starts browsers and databases: stopping only the first one leaves the rest running. Windows ends
// the whole tree. Elsewhere a command has a process group of its own, but Playwright gives each browser another one: the
// group is asked to stop, so that every program ends what it started, and killed only when it does not listen.
function stopTree(child) {
  if (windows) {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    return;
  }
  const signal = (name) => {
    try {
      process.kill(-child.pid, name);
    } catch {
      // The group has already ended
    }
  };
  signal('SIGINT');
  const timer = setTimeout(signal, PATIENCE_MS, 'SIGKILL');
  child.once('exit', () => clearTimeout(timer));
}

// Starts one command line. onEnd gets its exit code, unless this script stops it because it stops itself.
export function start(run, options, onEnd) {
  const child = spawn(run, { ...options, shell: true, detached: !windows });
  running.add(child);
  child.once('exit', (code) => {
    running.delete(child);
    if (!stopping) onEnd(code ?? 1);
  });
  return child;
}

export async function stopAll() {
  stopping = true;
  await Promise.all(
    [...running].map(
      (child) =>
        new Promise((resolve) => {
          child.once('exit', resolve);
          stopTree(child);
        })
    )
  );
}

// Ctrl+C, or a terminal that is closed: everything this script started ends first, then finish() ends the script
export function onStop(finish) {
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, () => stopAll().then(finish));
}

// Runs one command line with its output in a log file. Gives { ok, seconds, reason }.
export function runStep({ run, cwd, env, log, minutes }) {
  const started = Date.now();
  const output = openSync(log, 'w');
  return new Promise((resolve) => {
    let reason = '';
    const child = start(run, { cwd, env, stdio: ['ignore', output, output] }, (code) => {
      clearTimeout(timer);
      closeSync(output);
      if (code && !reason) reason = `exit code ${code}`;
      resolve({ ok: !reason, seconds: Math.round((Date.now() - started) / 1000), reason });
    });
    const timer = setTimeout(() => {
      reason = `stopped after ${minutes} minutes`;
      stopTree(child);
    }, minutes * 60000);
  });
}

// Waits until a server that was started gives its first good answer
export async function answers(url, seconds) {
  for (let left = seconds; left > 0; left -= 1) {
    if (await fetch(url).then((response) => response.ok, () => false)) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`${url} does not answer after ${seconds} seconds`);
}

// Does a program already answer on this port of this computer?
export const isTaken = (port) =>
  new Promise((resolve) => {
    const socket = connect({ port, host: 'localhost' });
    socket.once('error', () => resolve(false));
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
  });
