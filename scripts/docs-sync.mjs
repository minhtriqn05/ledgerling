// npm run docs:sync
// Writes what the code says into the documents: the blocks between <!-- facts:name --> and <!-- /facts --> (tables of
// endpoints, environment variables and scripts, the ER diagrams, the tree of folders, every number) and the addresses of
// the app, the API and the repository. The types of the API for the client come from the same place. npm run docs:check fails when somebody forgot to run this.
import { readAddresses, withOwnAddresses } from './lib/addresses.mjs';
import { SCHEMA, writeApiTypes } from './lib/api-types.mjs';
import { livingDocuments, syncDocument } from './lib/documents.mjs';
import { readFacts } from './lib/facts.mjs';
import { syncPushTexts } from './lib/push-texts.mjs';
import { readText, writeText } from './lib/repo.mjs';

// First: the server cannot be read without them
const texts = syncPushTexts();
const facts = await readFacts();
const { client: addresses } = await readAddresses();
const others = ['package.json', 'client/package.json', 'server/package.json'];

let changed = texts;
function update(path, old, text) {
  if (text === old) return;
  writeText(path, text);
  changed += 1;
  console.log(`updated ${path}`);
}

update(SCHEMA, readText(SCHEMA), writeApiTypes(facts.api));
for (const path of [...livingDocuments(facts.files), ...others]) {
  const old = readText(path);
  update(path, old, withOwnAddresses(path.endsWith('.md') ? syncDocument(path, old, facts) : old, addresses));
}
console.log(changed ? `${changed} files updated` : 'Every document already says what the code says');
process.exit(0);
