import { MISSING_WORDS, mergeRows, readTable, writeTable } from './blocks.mjs';
import { drawEntities, drawTree } from './diagrams.mjs';
import { NUMBERS, writeNumber } from './numbers.mjs';

// What goes between the marks of each block. A renderer gets the facts, the old text of the block and the language of the
// document, and gives the new text. A name that is no renderer is a number (numbers.mjs).

const code = (text) => `\`${text}\``;
const bare = (cell) => cell.replaceAll('`', '');

// A table whose first cells come from the code (key) and whose last cells are the words of people
const table = (old, keyOf, wanted) => {
  const parts = readTable(old);
  return `\n\n${writeTable({ ...parts, rows: mergeRows(parts.rows, wanted, keyOf) })}\n\n`;
};
const words = (cells, from, fallback, count = 1) => cells?.slice(from) ?? Array(count).fill(fallback);
const fence = (old, language, draw) => {
  const inside = old.match(/```\w*\n([\s\S]*?)\n```/)?.[1] ?? '';
  return `\n\n\`\`\`${language}\n${draw(inside)}\n\`\`\`\n\n`;
};

function endpoints({ endpoints: list }, old, language) {
  const wanted = list.map(({ method, path, auth, summary }) => ({
    key: `${method} ${path}`,
    group: path.split('/')[1],
    // The English document takes the summary of Swagger for a new route, a translation has to be written
    cells: (cells) => [method, code(path), auth, ...words(cells, 3, language === 'en' ? summary : MISSING_WORDS)],
  }));
  return table(old, (cells) => `${cells[0]} ${bare(cells[1])}`, wanted);
}

const environment = (side) => ({ environment: names }, old) =>
  table(old, (cells) => bare(cells[0]), names[side].map((name) => ({ key: name, cells: (cells) => [code(name), ...words(cells, 1, MISSING_WORDS, 3)] })));

// "npm run seed", and "npm test" or "npm start" for the names npm knows itself
const command = (name) => (['test', 'start'].includes(name) ? `npm ${name}` : `npm run ${name}`);

function scripts({ scripts: sides }, old) {
  const wanted = Object.entries(sides).flatMap(([side, names]) =>
    Object.keys(names).map((name) => ({
      key: `${side} ${command(name)}`,
      group: side,
      // What people add after the name stays: `npm run make-admin -- <email>`
      cells: (cells) => [side, cells?.[1] ?? code(command(name)), ...words(cells, 2, MISSING_WORDS)],
    }))
  );
  return table(old, (cells) => `${cells[0]} ${bare(cells[1]).split(' -- ')[0]}`, wanted);
}

function pages({ pages: list }, old) {
  const wanted = list.map(({ path, component }) => ({
    key: path,
    cells: (cells) => [code(path), code(component), ...words(cells, 2, MISSING_WORDS)],
  }));
  return table(old, (cells) => bare(cells[0]), wanted);
}

// The names of the tools as the badges and the tables write them → the package whose main version follows
const TOOLS = {
  React: 'react', Vite: 'vite', 'React Router': 'react-router-dom', 'TanStack Query': '@tanstack/react-query',
  Recharts: 'recharts', Express: 'express', Mongoose: 'mongoose', 'Socket.IO': 'socket.io', Vitest: 'vitest',
  'Node.js': 'node', TypeScript: 'typescript', Zod: 'zod',
};

// "React 19", "badge/React_19-20232a" and "badge/react-19-61dafb" with the version of package.json
function versions({ versions: majors, languages }, old) {
  let text = old.replace(/(Languages: |badge\/languages-)\d+/g, `$1${languages.length}`).replace(/(badge\/node-)\d+/g, `$1${majors.node}`);
  for (const [name, packageName] of Object.entries(TOOLS)) {
    if (!majors[packageName]) continue;
    const label = name.replace('.', '\\.').replace(' ', '[ _]');
    text = text.replace(new RegExp(`(?<![\\w.])(${label}[ _])\\d+`, 'g'), `$1${majors[packageName]}`);
    text = text.replace(new RegExp(`(badge/${name.toLowerCase()}-)\\d+(?=-)`, 'g'), `$1${majors[packageName]}`);
  }
  return text;
}

// The README shows what people write down. What the server keeps for itself (events, jobs, sums) has no createdAt.
const isWrittenByPeople = ({ embedded, fields }) => embedded || fields.some(({ name }) => name === 'createdAt');

const RENDERERS = {
  endpoints,
  pages,
  scripts,
  versions,
  'env-server': environment('server'),
  'env-client': environment('client'),
  tree: ({ files }, old) => fence(old, 'text', (inside) => drawTree(files, inside)),
  erd: ({ models }, old) => fence(old, 'mermaid', (inside) => drawEntities(models, inside)),
  'erd-short': ({ models }, old) => fence(old, 'mermaid', (inside) => drawEntities(models.filter(isWrittenByPeople), inside, { short: true })),
};

export function renderBlock(facts, name, old, language) {
  if (Object.hasOwn(RENDERERS, name)) return RENDERERS[name](facts, old, language);
  if (Object.hasOwn(NUMBERS, name)) return writeNumber(NUMBERS[name](facts), language);
  throw new Error(`<!-- facts:${name} -->: no script knows this block`);
}
