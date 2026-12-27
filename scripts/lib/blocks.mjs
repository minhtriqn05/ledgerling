// A block of a document that a script fills in: <!-- facts:name --> ... <!-- /facts -->. Inside a sentence it holds one
// number, on lines of its own a table, a diagram or a list. People write everything around it, and the words in it.

// Not after a backtick: `<!-- facts:name -->` in a sentence about the markers is no marker
const BLOCK = /(?<!`)<!-- facts:([\w.-]+) -->([\s\S]*?)<!-- \/facts -->/g;
const MARKS = /(?<!`)<!-- (?:facts:[\w.-]+|\/facts) -->/g;

// What a script cannot know: the words of a new row. `npm run docs:check` stays red until somebody wrote them.
export const MISSING_WORDS = '…';

export const fillBlocks = (text, render) => text.replace(BLOCK, (_, name, inside) => `<!-- facts:${name} -->${render(name, inside)}<!-- /facts -->`);
export const withoutBlocks = (text) => text.replace(BLOCK, (block) => block.replace(/[^\n]/g, ' '));

// An opening mark without its end would silently stop being filled in
export function brokenMarks(text) {
  const marks = [...text.matchAll(MARKS)].map(([mark]) => mark);
  return marks.filter((mark, index) => {
    const opens = mark.includes('facts:');
    return opens ? marks[index + 1] !== '<!-- /facts -->' : !marks[index - 1]?.includes('facts:');
  });
}

const cellsOf = (line) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((cell) => cell.trim());

export function readTable(text) {
  const [header, rule, ...rows] = text.trim().split('\n').filter((line) => line.trim().startsWith('|'));
  return { header, rule, rows: rows.map(cellsOf) };
}

export const writeTable = ({ header, rule, rows }) => [header, rule, ...rows.map((cells) => `| ${cells.join(' | ')} |`)].join('\n');

// The rows the code knows, in the order the document has them. A new row goes after the last one of its group, a row
// the code does not know any more disappears. wanted: [{ key, group, cells(oldCells) }]
export function mergeRows(rows, wanted, keyOf) {
  const known = new Map(rows.map((cells) => [keyOf(cells), cells]));
  const byKey = new Map(wanted.map((row) => [row.key, row]));
  const order = [...known.keys()].filter((key) => byKey.has(key));
  for (const { key, group } of wanted) {
    if (known.has(key)) continue;
    const last = order.findLastIndex((other) => byKey.get(other).group === group);
    order.splice(last === -1 ? order.length : last + 1, 0, key);
  }
  return order.map((key) => byKey.get(key).cells(known.get(key)));
}
