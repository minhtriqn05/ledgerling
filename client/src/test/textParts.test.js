import { describe, expect, it } from 'vitest';
import { wrongParts } from '../../scripts/text-parts.js';

// Written apart, so the checks of the repository do not take the examples for imports
const quoted = (path) => `'${path}'`;

const check = (files, parts) => wrongParts((file) => files[file] ?? '', [{ start: 'pages/A.tsx', parts }]);

describe('the texts a page uses are the ones it loads', () => {
  it('follows the imports of a page, also those that come later', () => {
    const files = {
      'pages/A.tsx': `import B from ${quoted('../components/B.tsx')};\nconst C = lazy(() => import(${quoted('./C.tsx')}));\nt('common.save')`,
      'components/B.tsx': "t('goals.title')",
      'pages/C.tsx': 't(`debts.kind.${kind}`)',
    };
    expect(check(files, ['app'])).toEqual([]);
    expect(check(files, [])).toEqual([
      expect.stringContaining('components/B.tsx: uses "goals.'),
      expect.stringContaining('pages/C.tsx: uses "debts.'),
    ]);
  });

  it('takes no file name and no type for a text', () => {
    const files = { 'pages/A.tsx': `import type { Goal } from ${quoted('./types.ts')};\nload('goals.ts')`, 'pages/types.ts': "'goals.title'" };
    expect(check(files, [])).toEqual([]);
  });

  it('does not count the pages that App.tsx only names', () => {
    const files = { 'pages/A.tsx': `import App from ${quoted('../App.tsx')};`, 'App.tsx': `const D = page(() => import(${quoted('./D.tsx')}));`, 'D.tsx': "t('goals.title')" };
    expect(check(files, [])).toEqual([]);
  });
});
