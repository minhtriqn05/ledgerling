import { describe, expect, it } from 'vitest';
import { checkCode, checkStyles, namedTwice } from '../../scripts/design-check.js';

const wrong = (declaration) => checkStyles(`.box {\n  ${declaration}\n}`).map(({ line, text }) => [line, text.split(':')[0]]);

describe('the design check', () => {
  it.each([
    ['color: #fff;', 'a color that is not a token'],
    ['border: 1px solid rgba(0, 0, 0, 0.2);', 'a color that is not a token'],
    ['background: linear-gradient(red, hsl(20 50% 50%));', 'a color that is not a token'],
    ["font-family: 'Inter', sans-serif;", 'a font that is not a token'],
    ['font-size: 13px;', 'a font size that is not a token'],
    ['font-size: 0.9rem;', 'a font size that is not a token'],
    ['border-radius: 12px;', 'a corner that is not a token'],
    ['padding: var(--space-2) 14px;', 'a space that is not a token'],
    ['margin-top: calc(var(--space-2) + 20px);', 'a space that is not a token'],
    ['gap: 1rem;', 'a space that is not a token'],
  ])('finds %s', (declaration, problem) => {
    expect(wrong(declaration)).toEqual([[2, problem]]);
  });

  it.each([
    'color: var(--color-text);',
    'background: color-mix(in srgb, var(--color-text) 8%, transparent);',
    'font-family: inherit;',
    'font-size: 0.5em;',
    'font-size: clamp(2rem, 1.5rem + 2.4vw, 3.25rem);',
    'border-radius: 50%;',
    'margin-top: 2px;',
    'padding: 1px var(--space-2);',
    'width: 240px;',
    '/* it was #fff with a padding of 14px */',
  ])('lets %s pass', (declaration) => {
    expect(wrong(declaration)).toEqual([]);
  });

  it('finds a color in the code of a component, but not in a comment or an address', () => {
    expect(checkCode("const a = 1;\nconst line = '#4a9fe3';")).toEqual([{ line: 2, text: 'a color that is not a token' }]);
    expect(checkCode("// cssVar('--x') -> '#4a9fe3'\nconst to = '#main';\nconst ref = `url(#${id})`;")).toEqual([]);
  });
});

describe('namedTwice', () => {
  it('finds a name that two of the three files give a value, and lets one file change its own names on a phone', () => {
    const palette = ':root {\n  --font-size-lead: 5rem;\n}';
    const parts = ':root {\n  --bar: 60px;\n}\n@media (max-width: 767px) {\n  :root {\n    --bar: 64px;\n  }\n}';

    expect(namedTwice([['styles/palette.css', palette], ['styles/parts.css', parts]])).toEqual([]);
    expect(namedTwice([['styles/palette.css', palette], ['styles/parts.css', ':root {\n  --font-size-lead: 1rem;\n}']])).toEqual([
      'src/styles/parts.css: --font-size-lead has a value in styles/palette.css already',
    ]);
  });
});
