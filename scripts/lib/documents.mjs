import { posix } from 'node:path';
import { MISSING_WORDS, brokenMarks, fillBlocks, withoutBlocks } from './blocks.mjs';
import { brokenLinks, codeBlocks, withoutCode } from './markdown.mjs';
import { mermaidProblems } from './mermaid.mjs';
import { NUMBERS } from './numbers.mjs';
import { parityProblems } from './parity.mjs';
import { renderBlock } from './render.mjs';
import { isPicture, isText } from './repo.mjs';

// The checks behind `npm run docs:check`. Each one gets { files, facts, read } and returns the problems as sentences, so
// a test can hand it a document with one wrong number and expect to hear about it.

const isMarkdown = (path) => path.endsWith('.md');
// History: these say what was true on their day
const isHistory = (path) => path === 'CHANGELOG.md' || path.startsWith('docs/review/');
export const livingDocuments = (files) => files.filter((path) => isMarkdown(path) && !isHistory(path));
const languageOf = (path) => (path.endsWith('.vi.md') ? 'vi' : 'en');

export const syncDocument = (path, text, facts) => fillBlocks(text, (name, old) => renderBlock(facts, name, old, languageOf(path)));

export function staleBlocks({ files, facts, read }) {
  return livingDocuments(files).flatMap((path) => {
    const text = read(path);
    const problems = brokenMarks(text).map((mark) => `${path}: ${mark} has no partner`);
    fillBlocks(text, (name, old) => {
      if (renderBlock(facts, name, old, languageOf(path)) !== old) problems.push(`${path}: the block "${name}" is older than the code: run npm run docs:sync`);
      if (old.includes(`| ${MISSING_WORDS} |`) || old.includes(` ${MISSING_WORDS}\n`) || old.includes(`"${MISSING_WORDS}"`)) {
        problems.push(`${path}: the block "${name}" has a new line without words: replace the ${MISSING_WORDS}`);
      }
      return old;
    });
    return problems;
  });
}

// "77 endpoints" typed by hand in a sentence is right today and wrong after the next route. Up to two words may stand
// before the noun: "77 REST endpoints", "8 app languages".
const counted = (nouns) => new RegExp(`(\\d[\\d.,]*)\\*{0,2} (?:[\\p{L}-]+ ){0,2}(?:${nouns})(?!\\p{L})`, 'giu');
const COUNTED = [
  [counted('endpoints?'), 'endpoints.count'],
  [counted('collections?'), 'collections'],
  [counted('languages|ngôn ngữ|translation files'), 'languages'],
  [counted('translation keys?|keys'), 'keys'],
  [counted('unit and API tests|unit test và test API'), 'unit.tests'],
];

export function handWrittenNumbers({ files, facts, read }) {
  return livingDocuments(files).flatMap((path) => {
    const lines = withoutCode(withoutBlocks(read(path))).split('\n');
    return lines.flatMap((line, index) =>
      COUNTED.flatMap(([pattern, name]) =>
        [...line.matchAll(pattern)]
          .filter(([, number]) => Number(number.replace(/\D/g, '')) !== NUMBERS[name](facts))
          .map(([text]) => `${path}:${index + 1}: "${text}", but the code has ${NUMBERS[name](facts)}`)
      )
    );
  });
}

export const readmesDiffer = ({ read }) => parityProblems(read('README.md'), read('README.vi.md')).map((problem) => `README.vi.md: ${problem}`);

// Names the app does not use any more: [old name, new name]
const OLD_NAMES = [
  [/\b(?:the )?Goals page\b/i, 'Savings page'],
  [/trang Mục tiêu(?![\p{L}])/iu, 'trang Tiết kiệm'],
];

export function oldNames({ files, read }) {
  return livingDocuments(files).flatMap((path) =>
    read(path).split('\n').flatMap((line, index) =>
      OLD_NAMES.filter(([old]) => old.test(line)).map(([old, now]) => `${path}:${index + 1}: "${line.match(old)[0]}" is called ${now} now`)
    )
  );
}

// Markdown takes a line that starts with a comment for HTML, up to its end: its `code` keeps the marks and the sentence is
// cut off after it. Such a line needs a word in front.
export const htmlLines = ({ files, read }) =>
  files.filter(isMarkdown).flatMap((path) =>
    withoutCode(read(path), { inline: false }).split('\n').flatMap((line, index) => {
      const text = line.replace(/^\s*(?:[-*+]|\d+\.)?\s*/, '');
      const hasWords = text.startsWith('<!--') && text.replace(/<!--.*?-->/g, '').trim();
      return hasWords ? [`${path}:${index + 1}: starts with a comment, so GitHub shows the line without its formatting: put a word in front`] : [];
    })
  );

export const deadLinks = ({ files, read }) => files.filter(isMarkdown).flatMap((path) => brokenLinks(path, files, read));

// assets/avatars/*.svg in the code, concept-a-*.svg in a document. A bare *.svg says nothing about a picture.
const GROUP = /[\w-][\w./-]*\*[\w./-]*\.(?:png|jpe?g|webp|avif|gif|ico|svg)\b/g;
const groupPattern = (group) => new RegExp(`(?:^|/)${group.split('*').map((part) => part.replaceAll('.', '\\.')).join('[^/]*')}$`);

export function unusedPictures({ files, read }) {
  const pictures = files.filter((path) => isPicture(path) && /^(docs|client\/public|client\/src)\//.test(path));
  const texts = files.filter((path) => isText(path) && !isPicture(path) && !path.endsWith('package-lock.json')).map((path) => ({ path, text: read(path) }));
  const groups = texts.flatMap(({ path, text }) => [...text.matchAll(GROUP)].map(([group]) => ({ pattern: groupPattern(group), inCode: !isMarkdown(path) })));
  const isUsed = (picture) => {
    const { base, name } = posix.parse(picture);
    if (texts.some(({ text }) => text.includes(base))) return true;
    // import.meta.glob loads a whole folder, so somebody still has to ask for the picture by its name
    // or by the parts its name is put together from: aurora-full is 'aurora' and 'full', coin-shadow is 'coin' and "-shadow."
    const isInCode = (word) => texts.some(({ path, text }) => /^client\/(src|scripts)\//.test(path) && (text.includes(`'${word}'`) || text.includes(`-${word}.`)));
    const isAskedFor = () => texts.some(({ text }) => text.includes(`'${name}'`)) || (name.includes('-') && name.split('-').every(isInCode));
    return groups.some(({ pattern, inCode }) => pattern.test(picture) && (!inCode || isAskedFor()));
  };
  return pictures.filter((path) => !isUsed(path)).map((path) => `${path}: no file uses this picture`);
}

export const wrongDiagrams = ({ files, read }) =>
  files.filter(isMarkdown).flatMap((path) =>
    codeBlocks(read(path), 'mermaid').flatMap((block) => mermaidProblems(block.text).map(({ line, text }) => `${path}:${block.line + line}: Mermaid cannot read: ${text}`))
  );
