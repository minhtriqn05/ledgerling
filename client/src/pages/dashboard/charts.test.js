import { expect, it, vi } from 'vitest';
import { needed } from '../../utils/codeLoading.js';
import { loadCapsules, loadRing } from './charts.js';

vi.mock('./DonutRing.jsx', () => ({ default: 'the ring' }));
vi.mock('./MonthCapsules.jsx', () => ({ default: 'the months' }));

it('the ring comes along with the months: it is there at once when the numbers are', async () => {
  expect((await loadCapsules()).default).toBe('the months');
  await vi.dynamicImportSettled();

  let ring;
  needed(loadRing)().then((code) => (ring = code.default));
  expect(ring).toBe('the ring');
});
