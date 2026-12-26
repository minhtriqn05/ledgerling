// Part of npm run lint
// The colors, fonts, corners and spaces of the app stand in three files (src/styles: palette, tokens, parts). This looks for
// values that were written anywhere else, for names that do not exist, and for tokens nobody uses.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const LAYERS = ['palette.css', 'tokens.css', 'parts.css'];
const COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch)a?\(/i;
const SPACE = /^(?:padding|margin|gap|row-gap|column-gap)(?:-[a-z-]+)?$/;
// Up to 3px it is a hairline that puts something right for the eye. Four and more is a step of the scale.
const LARGEST_NUDGE = 3;

const withoutComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));

// What is wrong with one declaration, or nothing
function wrongIn(property, value) {
  if (COLOR.test(value)) return 'a color';
  if (property === 'font-family' && !/^(?:var\(--font-[\w-]+\)|inherit)$/.test(value)) return 'a font';
  if (property === 'font-size' && /\d(?:px|rem)/.test(value) && !value.includes('var(') && !value.startsWith('clamp(')) return 'a font size';
  if (property === 'border-radius' && /\d(?:px|rem)/.test(value) && !/^[1-3]px$/.test(value)) return 'a corner';
  if (SPACE.test(property)) {
    const sizes = [...value.matchAll(/(\d+(?:\.\d+)?)(px|rem)/g)].map(([, size, unit]) => size * (unit === 'rem' ? 16 : 1));
    if (sizes.some((size) => size > LARGEST_NUDGE)) return 'a space';
  }
  return null;
}

export function checkStyles(css) {
  const found = [];
  withoutComments(css).split('\n').forEach((line, index) => {
    for (const [, property, value] of line.matchAll(/(?:^|[\s{;])([a-z-]+)\s*:\s*([^;{}]+)(?=[;}]|$)/g)) {
      const wrong = wrongIn(property, value.trim());
      if (wrong) found.push({ line: index + 1, text: `${wrong} that is not a token: ${property}: ${value.trim()}` });
    }
  });
  return found;
}

// A color in the code of a component. 'white' and 'transparent' are words of CSS and cannot be told from other words.
export function checkCode(code) {
  return withoutComments(code)
    .split('\n')
    .flatMap((line, index) => (/(['"`])(?:#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([^'"`]*)\1/i.test(line.replace(/\/\/.*/, '')) ? [{ line: index + 1, text: 'a color that is not a token' }] : []));
}

// A name that two files give a value: the later one wins everywhere, also where the first was meant
export function namedTwice(layers) {
  const first = new Map();
  const problems = [];
  for (const [name, text] of layers) {
    for (const [, token] of withoutComments(text).matchAll(/^\s*(--[\w-]+)\s*:/gm)) {
      if (!first.has(token)) first.set(token, name);
      else if (first.get(token) !== name) problems.push(`src/${name}: ${token} has a value in ${first.get(token)} already`);
    }
  }
  return problems;
}

function filesIn(folder, out = []) {
  for (const name of readdirSync(folder)) {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) filesIn(path, out);
    else out.push(path);
  }
  return out;
}

function checkApp(src) {
  const problems = [];
  const files = filesIn(src).filter((path) => /\.(?:css|tsx?)$/.test(path));
  const texts = new Map(files.map((path) => [relative(src, path).replaceAll('\\', '/'), readFileSync(path, 'utf8')]));
  const layer = (name) => LAYERS.some((file) => name === `styles/${file}`);

  const known = new Set();
  const used = new Set();
  for (const [name, text] of texts) {
    // A component gives values to variables of its own too, in its stylesheet or in a style prop
    for (const [, token] of text.matchAll(/['"\s{(](--[\w-]+)['"]?\s*:/g)) known.add(token);
    for (const [, token] of text.matchAll(/setProperty\(\s*['"](--[\w-]+)/g)) known.add(token);
    for (const [, token] of text.matchAll(/(?:var\(|['"`])(--[\w-]+)/g)) used.add(token);
    if (layer(name) || name === 'styles/fonts.css') continue;
    for (const { line, text: problem } of name.endsWith('.css') ? checkStyles(text) : checkCode(text)) problems.push(`src/${name}:${line} ${problem}`);
  }

  problems.push(...namedTwice(LAYERS.map((file) => [`styles/${file}`, texts.get(`styles/${file}`)])));
  for (const [name, text] of texts) {
    for (const [, token, next] of text.matchAll(/var\((--[\w-]+)([^\w-])/g)) {
      // With a second value behind a comma the variable may be missing; a name in a template goes on in the code
      if (next === ')' && !known.has(token)) problems.push(`src/${name} uses ${token}, which does not exist`);
    }
    if (!layer(name)) continue;
    for (const [, token] of text.matchAll(/^\s*(--[\w-]+)\s*:/gm)) {
      const inTemplate = [...used].some((part) => part.endsWith('-') && token.startsWith(part));
      if (!used.has(token) && !inTemplate) problems.push(`src/${name}: nobody uses ${token}`);
    }
  }
  return [...new Set(problems)];
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problems = checkApp(join(dirname(fileURLToPath(import.meta.url)), '..', 'src'));
  if (problems.length > 0) {
    console.error(`${problems.join('\n')}\n\ndesign-check found ${problems.length} problem(s).`);
    process.exit(1);
  }
  console.log('design-check OK: every color, font, corner and space is a token.');
}
