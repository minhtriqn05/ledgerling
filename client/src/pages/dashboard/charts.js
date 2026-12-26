import { inAdvance } from '../../utils/codeLoading.js';

// The code of the two charts of the Dashboard (components/Chart/lazyChart.jsx)
export const loadRing = () => import('./DonutRing.jsx');

// The months are on the page from its first moment on, while the ring waits for the numbers. Its code comes along with that of
// the months, so it is drawn together with the numbers and not after them.
export function loadCapsules() {
  inAdvance(loadRing);
  return import('./MonthCapsules.jsx');
}
