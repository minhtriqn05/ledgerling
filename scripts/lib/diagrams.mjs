import { MISSING_WORDS } from './blocks.mjs';

// The two drawings that follow the code: the ER diagram (entities and fields from the Mongoose schemas) and the tree of
// folders. The words of a line that is still there stay as people wrote them.

const TIMES = ['createdAt', 'updatedAt'];
const RELATION = /^\s*([A-Z_]+) (\S*--\S*) ([A-Z_]+) : (.+)$/;

// "user | admin, set by hand" with the values of the schema in front: a new value shows up, the words stay
const withValues = (note, values) => {
  if (!values.length) return note;
  const list = values.join(' | ');
  if (!note) return list;
  return /^[\w-]+(?: \| [\w-]+)+/.test(note) ? note.replace(/^[\w-]+(?: \| [\w-]+)+/, list) : note;
};

function readNotes(lines) {
  const notes = new Map();
  let entity = null;
  for (const line of lines) {
    entity = line.match(/^\s*([A-Z_]+) \{$/)?.[1] ?? entity;
    const [, name, note] = line.match(/^\s+\w+ (\w+)(?: (?:PK|FK|UK))*(?: "([^"]*)")?$/) ?? [];
    if (name && note) notes.set(`${entity}.${name}`, note);
  }
  return notes;
}

// Every reference of a schema needs its line; one that people have not drawn yet is added without words
function relationsOf(models, lines) {
  const names = new Set(models.map((model) => model.name));
  const drawn = lines.map((line) => line.match(RELATION)).filter((match) => match && names.has(match[1]) && names.has(match[3]));
  const known = new Set(drawn.map(([, from, , to]) => `${from} ${to}`));
  const missing = models.flatMap(({ name, fields }) =>
    fields
      .filter(({ ref }) => ref && !known.has(`${ref} ${name}`))
      .map(({ ref, required }) => `    ${ref} ${required ? '||' : '|o'}--o{ ${name} : "${MISSING_WORDS}"`)
  );
  return [...drawn.map(([line]) => line), ...new Set(missing)];
}

// short: without the ids and the timestamps, for the README
export function drawEntities(models, old, { short = false } = {}) {
  const lines = old.split('\n');
  const notes = readNotes(lines);
  const entities = models.map(({ name, fields }) => {
    const shown = fields.filter((field) => !short || (!TIMES.includes(field.name) && field.name !== '_id'));
    const rows = shown.map(({ name: field, type, key, values }) => {
      const note = withValues(notes.get(`${name}.${field}`), values);
      return `        ${[type, field, key, note && `"${note}"`].filter(Boolean).join(' ')}`;
    });
    return [`    ${name} {`, ...rows, '    }'].join('\n');
  });
  return ['erDiagram', ...relationsOf(models, lines), '', entities.join(short ? '\n' : '\n\n')].join('\n');
}

// These folders are opened in the tree; every folder directly inside them has a line
const OPENED = ['', 'client', 'client/src', 'server', 'server/src'];
const WIDTH = 24;

function readTree(text) {
  const words = new Map();
  const parents = [];
  for (const line of text.split('\n')) {
    const [, indent, name, note] = line.match(/^((?:[│ ] {3})*)[├└]── (\S+?)\/?(?:\s+(.*))?$/) ?? [];
    if (!name) continue;
    parents.length = indent.length / 4;
    parents.push(name);
    words.set(parents.join('/'), note ?? '');
  }
  return words;
}

export function drawTree(files, old) {
  const words = readTree(old);
  const place = (path) => ([...words.keys()].indexOf(path) + 1 || Infinity);
  const inside = (folder) => {
    const start = folder ? `${folder}/` : '';
    const names = files.filter((path) => path.startsWith(start) && path.slice(start.length).includes('/')).map((path) => path.slice(start.length).split('/')[0]);
    return [...new Set(names)].map((name) => start + name).sort((a, b) => place(a) - place(b) || a.localeCompare(b));
  };
  const draw = (folder, indent) =>
    inside(folder).flatMap((path, index, all) => {
      const last = index === all.length - 1;
      const note = words.get(path) ?? (OPENED.includes(path) ? '' : MISSING_WORDS);
      const line = `${indent}${last ? '└' : '├'}── ${path.split('/').at(-1)}/`;
      const next = OPENED.includes(path) ? draw(path, `${indent}${last ? ' ' : '│'}   `) : [];
      return [note ? `${line.padEnd(WIDTH - 1)} ${note}` : line, ...next];
    });
  return ['ledgerling/', ...draw('', '')].join('\n');
}
