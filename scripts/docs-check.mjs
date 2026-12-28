// npm run docs:check
// Fails when a document says something else than the code: old blocks or numbers, a Vietnamese README that differs from
// the English one, names the app no longer uses, links and pictures that lead nowhere, diagrams GitHub cannot draw.
import { readAddresses, wrongAddresses } from './lib/addresses.mjs';
import { oldApiTypes } from './lib/api-types.mjs';
import * as documents from './lib/documents.mjs';
import { readFacts } from './lib/facts.mjs';
import { oldPushTexts } from './lib/push-texts.mjs';
import { readText, reportAndExit } from './lib/repo.mjs';

const facts = await readFacts();
const context = { files: facts.files, facts, read: readText, addresses: await readAddresses() };

reportAndExit([
  ['Blocks filled in by docs:sync', documents.staleBlocks(context)],
  ['Types of the API in the client', oldApiTypes(context)],
  ['Texts of the push messages in the server', oldPushTexts()],
  ['Numbers in sentences', documents.handWrittenNumbers(context)],
  ['README.md and README.vi.md', documents.readmesDiffer(context)],
  ['Names of the app', documents.oldNames(context)],
  ['Lines that start with a comment', documents.htmlLines(context)],
  ['Links, anchors and pictures', documents.deadLinks(context)],
  ['Pictures without a use', documents.unusedPictures(context)],
  ['Mermaid diagrams', documents.wrongDiagrams(context)],
  ['Addresses of Ledgerling', wrongAddresses(context)],
]);
