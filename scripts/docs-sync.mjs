// npm run docs:sync
// Writes what the code says into the documents: the blocks between <!-- facts:name --> and <!-- /facts --> (tables of
// endpoints, environment variables and scripts, the ER diagrams, the tree of folders, every number) and the addresses of
// the app, the API and the repository. npm run docs:check fails when somebody forgot to run this.
import { readAddresses, withOwnAddresses } from './lib/addresses.mjs';
import { livingDocuments, syncDocument } from './lib/documents.mjs';
import { readFacts } from './lib/facts.mjs';
import { readText, writeText } from './lib/repo.mjs';

const facts = await readFacts();
const { client: addresses } = await readAddresses();
const others = ['package.json', 'client/package.json', 'server/package.json'];

let changed = 0;
for (const path of [...livingDocuments(facts.files), ...others]) {
  const old = readText(path);
  const text = withOwnAddresses(path.endsWith('.md') ? syncDocument(path, old, facts) : old, addresses);
  if (text === old) continue;
  writeText(path, text);
  changed += 1;
  console.log(`updated ${path}`);
}
console.log(changed ? `${changed} files updated` : 'Every document already says what the code says');
process.exit(0);
