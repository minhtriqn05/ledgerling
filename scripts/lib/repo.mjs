import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// The files of the repository, as GitHub sees them. Every script of this folder starts here.

export const ROOT = resolve(fileURLToPath(new URL('../../', import.meta.url)));

// Every file git knows or would add: a file that .gitignore hides is not in the list, because GitHub never gets it.
// The clean copy of `npm run ci:local` is no git repository, so it brings its own list (REPO_FILES, one path per line).
export function repoFiles(root = ROOT) {
  const list = process.env.REPO_FILES
    ? readFileSync(process.env.REPO_FILES, 'utf8').split('\n')
    : execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 2 ** 26 }).split('\0');
  // A file that was deleted but not committed yet is still in the list of git
  return [...new Set(list.map((path) => path.trim()).filter((path) => path && existsSync(join(root, path))))].sort();
}

// The same for a folder that is no repository of its own: its files without the ones .gitignore would hide
export function filesOf(folder) {
  const all = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).replaceAll('\\', '/'));
  // Exit code 1 means that nothing is hidden, a higher one that git could not tell
  const { status, stdout } = spawnSync('git', ['check-ignore', '--no-index', '--stdin', '-z'], { cwd: ROOT, input: all.join('\0'), encoding: 'utf8', maxBuffer: 2 ** 26 });
  if (status !== 0 && status !== 1) throw new Error('git cannot tell which files .gitignore hides');
  const hidden = new Set(stdout.split('\0'));
  return all.filter((path) => !hidden.has(path) && !path.startsWith('.git/')).sort();
}

export const inRepo = (path) => join(ROOT, path);

// Text with LF line endings, whatever the file has on this computer
export const readText = (path) => readFileSync(inRepo(path), 'utf8').replaceAll('\r\n', '\n');
export const readJson = (path) => JSON.parse(readText(path));
export const writeText = (path, text) => writeFileSync(inRepo(path), text);

const BINARY = /\.(png|jpe?g|webp|avif|gif|ico|woff2?|ttf|otf|pdf|zip)$/i;
export const isText = (path) => !BINARY.test(path);
export const isPicture = (path) => /\.(png|jpe?g|webp|avif|gif|ico|svg)$/i.test(path);

// Prints every check with its problems and ends the program: 0 when there are none, 1 when there is one
export function reportAndExit(checks) {
  for (const [name, problems] of checks) {
    console.log(`${problems.length ? 'RED  ' : 'OK   '}${name}`);
    for (const problem of problems) console.log(`       ${problem}`);
  }
  const count = checks.reduce((sum, [, problems]) => sum + problems.length, 0);
  console.log(count ? `\n${count} problem${count === 1 ? '' : 's'}` : '\nNo problems');
  process.exit(count ? 1 : 0);
}
