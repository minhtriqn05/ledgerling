import { cssVar } from './cssVar.js';

// The names of --chart-1 … --chart-8 in tokens.css, in the fixed order of docs/ui-style.md (their translations: colors.*)
const NAMES = ['sky', 'coral', 'teal', 'apricot', 'periwinkle', 'mint', 'cornflower', 'lime'];

// [{ token: '--chart-1', name: 'sky', hex: '#4A9FE3' }, ...]. The API stores a hex code in upper case, so each value is
// read from its token.
export const presetColors = () =>
  NAMES.map((name, index) => {
    const token = `--chart-${index + 1}`;
    return { token, name, hex: cssVar(token).toUpperCase() };
  });
