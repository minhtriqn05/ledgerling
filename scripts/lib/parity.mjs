import { codeBlocks, headings, links, tables, withoutCode } from './markdown.mjs';

// README.vi.md is the same document as README.md in Vietnamese: the same sections in the same order, and in each one the
// same tables, pictures, links and numbers. Only the words may differ.

const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const pad = (number) => String(number).padStart(2, '0');

// 1,551 and 95.8 in English, 1.551 and 95,8 in Vietnamese, and a date in either → one way of writing
const sameWay = {
  en: (text) =>
    text
      .replace(new RegExp(`(\\d{1,2}) (${MONTHS.join('|')}) (\\d{4})`, 'g'), (_, day, month, year) => `${year}${pad(MONTHS.indexOf(month) + 1)}${pad(day)}`)
      .replace(/(\d),(?=\d{3}(?!\d))/g, '$1'),
  vi: (text) =>
    text
      .replace(/(\d{1,2})\/(\d{1,2})\/(\d{4})/g, (_, day, month, year) => `${year}${pad(month)}${pad(day)}`)
      .replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1')
      .replace(/(\d),(?=\d)/g, '$1.'),
};

// The commands of the terminal blocks (their # comments are words) and the names in `backticks`
const codeOf = (text) => [
  ...codeBlocks(text, 'bash').flatMap((block) => block.text.split('\n').map((line) => line.replace(/\s*#.*$/, '').trim()).filter(Boolean)),
  ...[...withoutCode(text, { inline: false }).matchAll(/(`+)(?!`)(.*?[^`])\1(?!`)/g)].map(([, , name]) => name),
];

// Addresses, tags and code are the same in both languages and compared on their own
const prose = (text) =>
  text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\]\([^)]*\)/g, ']')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/(`+)(?!`)[\s\S]*?[^`]\1(?!`)/g, ' ');

function sectionsOf(text, language) {
  const found = headings(text);
  const lines = text.split('\n');
  return [{ title: 'the top', level: 0, line: 0 }, ...found].map((heading, index, all) => {
    const body = lines.slice(heading.line, (all[index + 1]?.line ?? lines.length + 1) - 1).join('\n');
    return {
      ...heading,
      tables: tables(body).map(({ columns, rows }) => `${columns} columns × ${rows.length} rows`),
      links: links(body).map(({ url }) => url),
      code: codeOf(body),
      numbers: sameWay[language](prose(body)).match(/\d+(?:\.\d+)?/g) ?? [],
    };
  });
}

// What only one of two lists has, counting repeats
function difference(left, right) {
  const rest = [...right];
  return left.filter((item) => {
    const at = rest.indexOf(item);
    if (at === -1) return true;
    rest.splice(at, 1);
    return false;
  });
}

export function parityProblems(english, vietnamese) {
  const en = sectionsOf(english, 'en');
  const vi = sectionsOf(vietnamese, 'vi');
  const shape = (sections) => sections.map(({ level }) => level).join('');
  if (shape(en) !== shape(vi)) {
    const at = en.findIndex((section, index) => section.level !== vi[index]?.level);
    return [`the sections differ from "${en[at === -1 ? en.length - 1 : at]?.title}" on (${en.length} in English, ${vi.length} in Vietnamese)`];
  }
  // The links between the two files and the anchors inside them point to the same place under another name
  const anchors = new Map(en.map((section, index) => [`#${section.anchor}`, `#${vi[index].anchor}`]));
  const translate = (url) => anchors.get(url) ?? url.replace(/^README\.vi\.md/, 'README.md');
  return en.flatMap((section, index) => {
    const other = vi[index];
    const where = `"${other.title}" (line ${other.line}) and "${section.title}"`;
    return [
      ['tables', section.tables, other.tables],
      ['links or pictures', section.links.map(translate), other.links.map((url) => url.replace(/^README\.vi\.md/, 'README.md'))],
      ['numbers', section.numbers, other.numbers],
      ['commands or names in code', section.code, other.code],
    ].flatMap(([what, left, right]) => {
      const missing = difference(left, right);
      const extra = difference(right, left);
      if (!missing.length && !extra.length) return [];
      return [`${where} have different ${what}: only in English: ${missing.join(', ') || 'nothing'}; only in Vietnamese: ${extra.join(', ') || 'nothing'}`];
    });
  });
}
