import { preprocessCSS, resolveConfig } from 'vite';
import { describe, expect, it } from 'vitest';
import { hoverOnly } from '../../scripts/hoverOnly.js';

// The CSS a style sheet becomes in the build, on one line with one space between its parts
async function build(css) {
  const config = await resolveConfig({ configFile: false, css: { postcss: { plugins: [hoverOnly()] } } }, 'build');
  const { code } = await preprocessCSS(css, 'styles.css', config);
  return code.replace(/[{}]/g, '$& ').replace(/\s+/g, ' ').trim();
}

describe('hoverOnly', () => {
  it('keeps a hover style for a device that can hover, in its place among the other rules', async () => {
    expect(await build('.a { color: red } .a:hover { color: blue } .a:active { color: green }')).toBe(
      '.a { color: red } @media (hover: hover) { .a:hover { color: blue } } .a:active { color: green }',
    );
  });

  it('leaves the other selectors of the same rule to every device', async () => {
    expect(await build('.a:hover:not(:disabled), .a:focus-visible { color: blue }')).toBe(
      '.a:focus-visible { color: blue } @media (hover: hover) { .a:hover:not(:disabled) { color: blue } }',
    );
  });

  it('does not touch what already asks for a device that can hover, or asks for something else as well', async () => {
    const asked = '@media (hover: hover) and (min-width: 700px) { .a:hover { color: blue } }';
    expect(await build(asked)).toBe(asked);
    expect(await build('@media (min-width: 700px) { .a:hover { color: blue } }')).toBe(
      '@media (min-width: 700px) { @media (hover: hover) { .a:hover { color: blue } } }',
    );
  });
});
