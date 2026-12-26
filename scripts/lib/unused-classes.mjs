import { posix } from 'node:path';

// Classes of a CSS module that no component of it names. A component that picks a class with a variable
// (styles[tone]) counts as a user of every class whose name stands somewhere in its code or in the files it imports.

const CLASS = /\.([a-zA-Z_][\w-]*)(?=[^{}]*\{)/g;
const IMPORT = /import\s+(\w+)\s+from\s+['"](\.[^'"]+\.module\.css)['"]/g;

// :global(...) holds a class of a library, which no component of the sheet can name
const ownText = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/:global\([^)]*\)/g, '');
const classesOf = (css) => new Set([...ownText(css).matchAll(CLASS)].map(([, name]) => name));

export function unusedClasses(files, read) {
  const code = files.filter((path) => /\.(jsx?|tsx?)$/.test(path) && !/\.test\.\w+$/.test(path)).map((path) => ({ path, text: read(path) }));
  const users = new Map();
  for (const { path, text } of code) {
    for (const [, name, target] of text.matchAll(IMPORT)) {
      const sheet = posix.normalize(posix.join(posix.dirname(path), target));
      users.set(sheet, [...(users.get(sheet) ?? []), { name, text }]);
    }
  }
  const all = code.map(({ text }) => text).join('\n');
  const names = (user, className) => new RegExp(`\\b${user.name}\\.${className}\\b`).test(user.text);
  const picksByVariable = (user) => new RegExp(`\\b${user.name}\\[`).test(user.text);

  return files
    .filter((path) => path.endsWith('.module.css'))
    .flatMap((sheet) => {
      const its = users.get(sheet) ?? [];
      if (its.length === 0) return [`${sheet}: no component imports it`];
      return [...classesOf(read(sheet))]
        .filter((name) => !its.some((user) => names(user, name)))
        .filter((name) => !(its.some(picksByVariable) && new RegExp(`\\b${name}\\b`).test(all)))
        .map((name) => `${sheet}: .${name}`);
    });
}
