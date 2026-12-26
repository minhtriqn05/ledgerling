import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { brokenMarks, fillBlocks, mergeRows, readTable, writeTable } from '../lib/blocks.mjs';
import { drawEntities, drawTree } from '../lib/diagrams.mjs';
import { writeNumber } from '../lib/numbers.mjs';

describe('blocks', () => {
  it('fills in what is between the marks and leaves the rest', () => {
    const text = 'About <!-- facts:keys -->10<!-- /facts --> keys, see `<!-- facts:name -->`.';
    assert.equal(fillBlocks(text, (name) => (name === 'keys' ? '12' : 'wrong')), 'About <!-- facts:keys -->12<!-- /facts --> keys, see `<!-- facts:name -->`.');
  });

  it('knows a mark without its partner', () => {
    assert.deepEqual(brokenMarks('<!-- facts:a -->1<!-- /facts --> <!-- facts:b -->2'), ['<!-- facts:b -->']);
    assert.deepEqual(brokenMarks('1<!-- /facts -->'), ['<!-- /facts -->']);
  });

  it('keeps the words of a row, adds a new one next to its group and drops an old one', () => {
    const { rows, ...table } = readTable('| Path | Words |\n|---|---|\n| /a/1 | one \\| 1 |\n| /b | two |\n| /gone | x |');
    const row = (key) => ({ key, group: key.split('/')[1], cells: (cells) => [key, cells?.[1] ?? 'new'] });
    const merged = mergeRows(rows, ['/a/1', '/a/2', '/b'].map(row), (cells) => cells[0]);
    assert.equal(writeTable({ ...table, rows: merged }), '| Path | Words |\n|---|---|\n| /a/1 | one \\| 1 |\n| /a/2 | new |\n| /b | two |');
  });
});

describe('drawings', () => {
  const field = (name, more = {}) => ({ name, type: 'string', key: '', values: [], ...more });
  const user = { name: 'USER', fields: [field('_id', { type: 'ObjectId', key: 'PK' }), field('role', { values: ['user', 'admin', 'guest'] })] };
  const wallet = { name: 'WALLET', fields: [field('userId', { type: 'ObjectId', key: 'FK', ref: 'USER', required: true }), field('name')] };

  it('draws the fields of the schemas with the words people wrote and the values of today', () => {
    const old = 'erDiagram\n    USER {\n        string role "user | admin, set by hand"\n        string gone "old"\n    }';
    assert.equal(
      drawEntities([user, wallet], old, { short: true }),
      'erDiagram\n    USER ||--o{ WALLET : "…"\n\n    USER {\n        string role "user | admin | guest, set by hand"\n    }\n    WALLET {\n        ObjectId userId FK\n        string name\n    }'
    );
  });

  it('draws every folder, with a gap for the words of a new one', () => {
    const tree = drawTree(['client/src/api/a.js', 'client/e2e/b.js', 'docs/c.md'], 'ledgerling/\n├── client/             the app\n│   └── src/\n└── docs/               the documents');
    assert.equal(tree, ['ledgerling/', '├── client/             the app', '│   ├── src/', '│   │   └── api/        …', '│   └── e2e/            …', '└── docs/               the documents'].join('\n'));
  });
});

describe('numbers', () => {
  it('writes them the way each language does', () => {
    assert.equal(writeNumber(1551, 'en'), '1,551');
    assert.equal(writeNumber(1551, 'vi'), '1.551');
    assert.equal(writeNumber({ value: 95.81, digits: 1, unit: '%' }, 'vi'), '95,8%');
    assert.equal(writeNumber([75, 78], 'en'), '75–78');
    assert.equal(writeNumber([98, 98], 'en'), '98');
    assert.equal(writeNumber({ date: '2026-12-25' }, 'en'), '25 December 2026');
    assert.equal(writeNumber({ date: '2026-12-25' }, 'vi'), '25/12/2026');
  });
});
