import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { wrongImports } from '../lib/imports.mjs';
import { missingLinuxPackages } from '../lib/lockfile.mjs';
import { linesOf, playwrightResult, vitestPassed } from '../lib/measure.mjs';
import { privateParts } from '../lib/privacy.mjs';
import { filesOf, readText, repoFiles } from '../lib/repo.mjs';
import { addressesIn } from '../lib/web.mjs';

describe('repo:check finds', () => {
  // The path is put in here, or this file would seem to import it
  const importing = (path) => `import x from '${path}';`;
  const check = (text) => wrongImports(['src/App.jsx', 'src/Button.jsx', 'src/api/index.js'], (path) => (path === 'src/App.jsx' ? text : ''));

  it('an import Linux cannot follow', () => {
    assert.deepEqual(check(`${importing('./Button.jsx')}\n${importing('./api')}`), []);
    assert.match(check(importing('./button.jsx'))[0], /is written src\/Button\.jsx on the disk/);
    assert.match(check(importing('./Secret.jsx'))[0], /is not in the repository/);
    assert.deepEqual(check(`// ${importing('./Example.jsx')}`), []);
    assert.match(check(importing('../../elsewhere.js'))[0], /is not in the repository/);
  });

  it('the script of a page and a folder of pictures Linux cannot find', () => {
    const files = ['app/index.html', 'app/src/main.jsx', 'app/public/icon.svg', 'app/src/avatars/cat.svg'];
    const inFile = (name) => (text) => wrongImports(files, (path) => (path === name ? text : ''));
    const page = inFile('app/index.html');
    assert.deepEqual(page('<link href="/icon.svg"><script src="/src/main.jsx"></script><a href="//elsewhere.dev/a.js">'), []);
    assert.match(page('<script src="/src/Main.jsx"></script>')[0], /is written app\/src\/main\.jsx on the disk/);
    const code = inFile('app/src/main.jsx');
    const glob = (...paths) => `import.meta.${'glob'}([${paths.map((path) => `'${path}'`).join(', ')}], { eager: true })`;
    assert.deepEqual(code(glob('./avatars/*.svg', '!./avatars/dog.svg')), []);
    assert.match(code(glob('./Avatars/*.svg'))[0], /is written app\/src\/avatars on the disk/);
  });

  it('a lock file without the Linux part of a package', () => {
    const packages = { 'node_modules/rolldown': { optionalDependencies: { '@rolldown/binding-linux-x64-gnu': '1', '@rolldown/binding-win32-x64-msvc': '1' } } };
    assert.equal(missingLinuxPackages({ packages }).length, 1);
    assert.deepEqual(missingLinuxPackages({ packages: { ...packages, 'node_modules/@rolldown/binding-linux-x64-gnu': {} } }), []);
  });

  // The samples are put together here, so this file itself holds nothing that looks private
  it('an e-mail address, a phone number and the path of a computer', () => {
    const kinds = (text) => privateParts(text).map(({ kind }) => kind);
    assert.deepEqual(kinds(`write to ${['someone', 'mail.vn'].join('@')}`), ['e-mail address']);
    assert.deepEqual(kinds(`call ${['0912', '345', '678'].join(' ')}`), ['phone number']);
    const number = ['0912', '345', '678'].join('');
    for (const text of [`${number}, mail me`, `A name,${number},Hanoi`, `https://zalo.me/${number}`, `(+84) ${number.slice(1)}`]) assert.deepEqual(kinds(text), ['phone number'], text);
    for (const parts of [['C:', 'Users', 'someone', 'app'], ['c:', 'users', 'Someone']]) {
      for (const slash of ['\\', '/']) assert.deepEqual(kinds(parts.join(slash)), ['path of a computer'], parts.join(slash));
    }
    for (const start of ['', '/c', '/mnt/c', 'file://']) assert.deepEqual(kinds([start, 'Users', 'someone', 'x'].join('/')), ['path of a computer'], start);
    assert.deepEqual(kinds(['a', '163.com'].join('@')), ['e-mail address']);
    assert.deepEqual(kinds('demo@example.com you@Example.COM 1@users.noreply.github.com swagger-ui@5.17.14 20261225 1700000000000 2.000.000 /api/users/me 1,0912345678,2'), []);
  });
});

describe('the clean copy of ci:local', () => {
  it('leaves out what .gitignore hides, also from a folder that was put aside', () => {
    const folder = mkdtempSync(join(tmpdir(), 'put-aside-'));
    const rules = repoFiles().filter((path) => basename(path) === '.gitignore');
    const shown = [...rules, 'README.md', 'client/src/App.jsx'].sort();
    for (const path of [...shown, 'client/dist/old.js', 'server/node_modules/x/index.js', 'server/.env']) {
      mkdirSync(dirname(join(folder, path)), { recursive: true });
      writeFileSync(join(folder, path), rules.includes(path) ? readText(path) : '');
    }
    assert.deepEqual(filesOf(folder), shown);
    rmSync(folder, { recursive: true });
  });
});

describe('the numbers of a run', () => {
  it('come from its logs', () => {
    assert.equal(vitestPassed(' Test Files  43 passed (43)\n      Tests  794 passed (794)\n'), 794);
    assert.deepEqual(playwrightResult('\n  15 skipped\n  393 passed (25.1m)\n'), { passed: 393, skipped: 15 });
    assert.throws(() => vitestPassed('nothing'), /the log has no/);
  });

  it('and from the coverage of a folder', () => {
    const file = (covered, total) => ({ lines: { covered, total } });
    assert.equal(linesOf({ 'C:\\x\\src\\utils\\a.js': file(9, 10), '/x/src/utils/b.js': file(10, 10), '/x/src/pages/c.js': file(0, 10) }, '/src/utils/'), 95);
  });
});

describe('docs:links reads', () => {
  it('the addresses without the marks around them', () => {
    const urls = (text) => addressesIn(text).map(({ url }) => url);
    const text = 'See [docs](https://vite.dev/guide/), https://react.dev. or <https://a.dev/x_(y)> and "https://b.dev/#top" but not http://localhost:4000 or https://example.com/a';
    assert.deepEqual(urls(text), ['https://vite.dev/guide/', 'https://react.dev', 'https://a.dev/x_(y)', 'https://b.dev/']);
    assert.deepEqual(urls('[![CI](https://a.dev/badge.svg)](https://a.dev/ci)'), ['https://a.dev/badge.svg', 'https://a.dev/ci']);
    assert.deepEqual(urls('git clone https://a.dev/app.git (without https://)'), ['https://a.dev/app']);
    assert.deepEqual(urls('<link rel="preconnect" href="https://fonts.dev" />'), []);
  });
});
