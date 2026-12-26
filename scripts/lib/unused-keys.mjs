// Translation keys no code asks for. A key counts as used when the code holds it ('nav.budgets'), or the start of a key it
// finishes with a variable (`errors.${code}`).

const SOURCE = 'client/src/locales/en.json';
const PLURAL = /_(zero|one|two|few|many|other)$/;

const keysOf = (value, prefix = '') =>
  Object.entries(value).flatMap(([key, child]) => (typeof child === 'object' ? keysOf(child, `${prefix}${key}.`) : [`${prefix}${key}`]));

export function unusedKeys(files, read) {
  const code = files.filter((path) => /^(client\/(src|scripts)|server\/src)\/.*\.(js|jsx|ts|tsx)$/.test(path) && !/\.test\.\w+$/.test(path)).map(read).join('\n');
  const written = new Set([...code.matchAll(/['"`]([\w-]+(?:\.[\w-]+)+)['"`]/g)].map(([, key]) => key));
  const starts = [...new Set([...code.matchAll(/`([\w-]+\.(?:[\w-]+\.)*[\w-]*)\$\{/g)].map(([, start]) => start))];
  return keysOf(JSON.parse(read(SOURCE)))
    .map((key) => key.replace(PLURAL, ''))
    .filter((key, index, keys) => keys.indexOf(key) === index && !written.has(key) && !starts.some((start) => key.startsWith(start)))
    .map((key) => `${SOURCE}: ${key}`);
}
