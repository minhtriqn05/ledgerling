import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { importCycles } from '../lib/cycles.mjs';
import { longFiles } from '../lib/length.mjs';
import { unusedClasses } from '../lib/unused-classes.mjs';
import { unusedKeys } from '../lib/unused-keys.mjs';

// The checks get a repository of a few lines: { path: text }
const run = (check, repository) => check(Object.keys(repository), (path) => repository[path]);
// The path is put in here, or this file would seem to import it
const importing = (path, name = 'x') => `import ${name} from '${path}';`;
const importingLater = (path) => `const later = () => import('${path}');`;

describe('npm run quality finds', () => {
  it('files that import each other in a circle', () => {
    const cycle = { 'a.js': importing('./b.js'), 'b.js': importing('./c.js'), 'c.js': importing('./a.js') };
    assert.deepEqual(run(importCycles, cycle), ['a.js -> b.js -> c.js -> a.js']);
    // Two ways to the same file are no circle, and a file that is loaded later waits for nobody
    assert.deepEqual(run(importCycles, { ...cycle, 'c.js': importingLater('./a.js') }), []);
    assert.deepEqual(run(importCycles, { 'a.js': importing('./b.js') + importing('./c.js'), 'b.js': importing('./c.js'), 'c.js': '' }), []);
  });

  it('a file that grew too long, but no translation, no test, and no list that has a reason', () => {
    const long = 'line\n'.repeat(301);
    const names = (paths) => run(longFiles, Object.fromEntries(paths.map((path) => [path, long]))).map((problem) => problem.split(':')[0]);
    assert.deepEqual(names(['client/src/App.jsx', 'client/src/App.module.css']), ['client/src/App.jsx', 'client/src/App.module.css']);
    assert.deepEqual(names(['client/src/locales/en.json', 'client/src/App.test.jsx', 'server/tests/api.test.js', 'server/src/config/swagger.js', 'README.md']), []);
    // A file on that list has a limit of its own
    assert.equal(run(longFiles, { 'server/src/config/swagger.js': 'line\n'.repeat(2000) }).length, 1);
    assert.deepEqual(run(longFiles, { 'client/src/App.jsx': 'line\n'.repeat(300) }), []);
  });

  it('a translation no code asks for', () => {
    const locale = JSON.stringify({ nav: { budgets: 'Budgets', old: 'Old' }, errors: { A: 'a', B: 'b' }, rows: { x_one: '1 row', x_other: 'rows' } });
    const code = "t('nav.budgets'); t(`errors.${code}`); t('rows.x', { count });";
    const repository = { 'client/src/locales/en.json': locale, 'client/src/App.jsx': code, 'client/src/App.test.jsx': "t('nav.old')" };
    assert.deepEqual(run(unusedKeys, repository), ['client/src/locales/en.json: nav.old']);
  });

  it('a class no component names', () => {
    const sheet = '/* .note { } */ .card { color: red; } .card:hover .title { color: blue; } @media print { .paper { color: black; } } .good { } .bad { } .card > :global(.library-part) { }';
    const named = `${importing('./Card.module.css', 'styles')} <a className={styles.card}><b className={styles.title} /></a>; const tone = 'good';`;
    const check = (code) => run(unusedClasses, { 'Card.module.css': sheet, 'Card.jsx': code });
    assert.deepEqual(check(named), ['Card.module.css: .paper', 'Card.module.css: .good', 'Card.module.css: .bad']);
    // A class that is picked by a variable: its name has to stand somewhere
    assert.deepEqual(check(`${named} styles[tone]; styles.paper`), ['Card.module.css: .bad']);
    assert.deepEqual(check('export default 1'), ['Card.module.css: no component imports it']);
  });
});
