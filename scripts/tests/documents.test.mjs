import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { readAddresses, wrongAddresses } from '../lib/addresses.mjs';
import * as documents from '../lib/documents.mjs';
import { readFacts } from '../lib/facts.mjs';
import { mermaidProblems } from '../lib/mermaid.mjs';
import { readText } from '../lib/repo.mjs';

// The real documents with one mistake in them: every check has to notice its kind of mistake
let context;
before(async () => {
  const facts = await readFacts();
  context = { files: facts.files, facts, read: readText, addresses: await readAddresses() };
});

const withMistake = (file, from, to) => ({
  ...context,
  read: (path) => {
    const text = readText(path);
    if (path !== file) return text;
    assert.match(text, typeof from === 'string' ? new RegExp(from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) : from, `${file} has the text this test changes`);
    return text.replace(from, to);
  },
});
const finds = (check, changed, expected) => {
  const known = new Set(check(context));
  const problems = check(changed).filter((problem) => !known.has(problem));
  assert.ok(problems.some((problem) => expected.test(problem)), `expected ${expected}, got:\n${problems.join('\n') || 'no problem'}`);
};

describe('docs:check finds', () => {
  it('a number that is older than the code', () => {
    finds(documents.staleBlocks, withMistake('README.md', /(<!-- facts:endpoints\.count -->)\d+/, '$1999'), /README\.md: the block "endpoints\.count" is older/);
  });

  it('a row of a table that is older than the code', () => {
    finds(documents.staleBlocks, withMistake('README.md', /\| GET \| `\/health` .*\n/, ''), /README\.md: the block "endpoints" is older/);
  });

  it('a new row nobody has described yet', () => {
    finds(documents.staleBlocks, withMistake('README.vi.md', /(\| GET \| `\/health` \| – \| ).*(\|\n)/, '$1… $2'), /has a new line without words/);
  });

  it('a mark without its end', () => {
    finds(documents.staleBlocks, withMistake('README.md', '<!-- /facts -->', ''), /has no partner/);
  });

  it('a number typed by hand that differs from the code', () => {
    finds(documents.handWrittenNumbers, withMistake('docs/api.md', /$/, '\nLedgerling has 12 endpoints.\n'), /docs\/api\.md:\d+: "12 endpoints", but the code has \d+/);
    finds(documents.handWrittenNumbers, withMistake('docs/api.md', /$/, '\nIt answers on **12** REST API endpoints in 3 app languages.\n'), /"12\*\* REST API endpoints", but the code has \d+/);
  });

  it('a number, a table row, a picture or a section only one README has', () => {
    const { readmesDiffer } = documents;
    finds(readmesDiffer, withMistake('README.vi.md', /$/, '\nThêm 4321 dòng.\n'), /different numbers: .*4321/);
    finds(readmesDiffer, withMistake('README.vi.md', /\| `PORT` .*\n/, ''), /different tables/);
    finds(readmesDiffer, withMistake('README.vi.md', 'docs/screenshots/settings-1440.jpg', 'docs/screenshots/admin-1440.jpg'), /different links or pictures/);
    finds(readmesDiffer, withMistake('README.vi.md', /$/, '\n## Thêm\n'), /the sections differ/);
    finds(readmesDiffer, withMistake('README.vi.md', 'npm run setup  ', 'npm run setpu  '), /different commands or names in code: only in English: npm run setup; only in Vietnamese: npm run setpu/);
    finds(readmesDiffer, withMistake('README.vi.md', '`JWT_SECRET`', '`JWT_SECRTE`'), /JWT_SECRTE/);
  });

  it('a name the app no longer uses', () => {
    finds(documents.oldNames, withMistake('docs/architecture.md', /$/, '\nOpen the Goals page.\n'), /is called Savings page now/);
  });

  it('a line that starts with a comment, and leaves alone a comment on a line of its own', () => {
    const { htmlLines } = documents;
    finds(htmlLines, withMistake('docs/testing.md', 'The <!-- facts:client.files -->', '<!-- facts:client.files -->'), /docs\/testing\.md:\d+: starts with a comment/);
    finds(htmlLines, withMistake('README.md', '- The app speaks <!-- facts:languages -->', '- <!-- facts:languages -->'), /README\.md:\d+: starts with a comment/);
    assert.deepEqual(htmlLines({ files: ['a.md'], read: () => '<!-- facts:tree -->\n\nText with `code`.\n' }), []);
  });

  it('a link, an anchor or a picture that does not exist', () => {
    const { deadLinks } = documents;
    finds(deadLinks, withMistake('README.md', '(docs/architecture.md)', '(docs/architekture.md)'), /docs\/architekture\.md does not exist/);
    finds(deadLinks, withMistake('README.md', '(#getting-started)', '(#get-started)'), /no heading gives this anchor/);
    finds(deadLinks, withMistake('README.md', 'docs/screenshots/settings-1440.jpg', 'docs/screenshots/setting-1440.jpg'), /setting-1440\.jpg does not exist/);
  });

  it('a picture nobody uses', () => {
    // The names are put together here, or this file would seem to use the pictures
    const forgotten = ['forgotten', '1440.jpg'].join('-');
    finds(documents.unusedPictures, { ...context, files: [...context.files, `docs/screenshots/${forgotten}`] }, new RegExp(`${forgotten}: no file uses this picture`));
    // The whole folder of avatars is loaded, but nobody can choose one that is not in the catalog
    const avatar = `${['forgotten', 'Face'].join('')}.svg`;
    finds(documents.unusedPictures, { ...context, files: [...context.files, `client/src/assets/avatars/${avatar}`] }, new RegExp(`${avatar}: no file uses this picture`));
  });

  it('a diagram GitHub cannot draw', () => {
    finds(documents.wrongDiagrams, withMistake('README.md', 'flowchart LR', 'flowchart LR\n    App --> --> SW'), /Mermaid cannot read/);
  });

  it('text with brackets but without quotes, and blocks of a sequence that do not fit', () => {
    const flow = (line) => mermaidProblems(`flowchart LR\n  ${line}`);
    const sequence = (...lines) => mermaidProblems(['sequenceDiagram', ...lines].join('\n'));
    assert.deepEqual(flow('A["text (x)"] -->|"a (b)"| B[plain words] & C{maybe} --> endpoint'), []);
    for (const line of ['A[text (x)] --> B', 'A -->|a (b)| B', 'A[a {b}]', 'A[a | b]', 'A(a [b])', 'A --> end', 'subgraph S[a (b)]\n end']) assert.equal(flow(line).length > 0, true, line);
    assert.deepEqual(sequence('A->>+B: ask', 'alt yes', 'B-->>-A: fine', 'else no', 'B-->>A: sorry', 'end', 'activate A', 'deactivate A'), []);
    for (const lines of [['A->>B: one; two'], ['deactivate A'], ['B-->>-A: done'], ['opt maybe', 'else', 'end'], ['loop always', 'A->>B: ask']]) assert.equal(sequence(...lines).length, 1, lines.join(' / '));
  });

  it('another address of the app, the API or the repository', () => {
    const { client, server } = context.addresses;
    finds(wrongAddresses, withMistake('SECURITY.md', client.APP_URL, 'https://ledgerling-old.vercel.app'), /SECURITY\.md:\d+: https:\/\/ledgerling-old\.vercel\.app/);
    const { host } = new URL(client.APP_URL);
    finds(wrongAddresses, withMistake('.github/ISSUE_TEMPLATE/bug_report.yml', host, 'ledgerling-old.vercel.app'), /bug_report\.yml:\d+: ledgerling-old\.vercel\.app/);
    const moved = { ...context, addresses: { client, server: { ...server, API_ORIGIN: 'https://ledgerling-api-2.onrender.com' } } };
    finds(wrongAddresses, moved, /API_ORIGIN is .* in the app, but .* in the API/);
  });
});
