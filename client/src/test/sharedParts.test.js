import { describe, expect, it } from 'vitest';
import { comesWith, sharedParts } from '../../scripts/sharedParts.js';

// main.tsx needs the button at once, the page with its dialog comes later
const imports = {
  '/src/main.jsx': ['/src/components/Button.jsx'],
  '/src/components/Button.jsx': ['/src/components/Icon.jsx'],
  '/src/components/Icon.jsx': ['/src/components/Button.jsx'],
};
const context = { getModuleInfo: (id) => (imports[id] ? { importedIds: imports[id] } : null) };

describe('the file with the shared parts', () => {
  it('knows what comes with a file, also when two files ask for each other', () => {
    expect([...comesWith('/src/main.jsx', (id) => imports[id])]).toEqual(Object.keys(imports));
  });

  it('leaves what the first download needs where it is', () => {
    const { name } = sharedParts('/src/main.jsx').groups.at(-1);
    expect(name('/src/components/Icon.jsx', context)).toBeNull();
    expect(name('\\src\\components\\Icon.jsx', context)).toBeNull();
    expect(name('/src/components/Dialog.jsx', context)).toBe('shared');
  });

  it('takes only our own code and the icons', () => {
    const { test } = sharedParts().groups.at(-1);
    expect(test.test('C:\\app\\src\\hooks\\useModal.js')).toBe(true);
    expect(test.test('/app/node_modules/lucide-react/dist/esm/icons/x.js')).toBe(true);
    expect(test.test('/app/src/pages/DashboardPage.jsx')).toBe(false);
    expect(test.test('/app/node_modules/papaparse/papaparse.js')).toBe(false);
  });

  it('gives the charts a file of their own, before the shared one can take them', () => {
    const [charts, shared] = sharedParts().groups;
    expect(charts.test.test('C:\\app\\src\\components\\Chart\\Plot.tsx')).toBe(true);
    expect(charts.test.test('/app/src/utils/chartPaths.ts')).toBe(true);
    expect(charts.test.test('/app/src/components/Button/Button.tsx')).toBe(false);
    expect(charts.priority).toBeGreaterThan(shared.priority ?? 0);
  });
});
