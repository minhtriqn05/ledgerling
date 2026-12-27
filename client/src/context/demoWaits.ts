// Somebody is looking at the packed demo while the server wakes up (earlyDemo.ts). There is no token yet, so this mark tells a page
// that is loaded again meanwhile to open the demo once more, instead of asking for a login. It belongs to this tab.
export const DEMO_WAITS_KEY = 'ledgerling.demoWaits';

export function demoWaits() {
  try {
    return !localStorage.getItem('token') && sessionStorage.getItem(DEMO_WAITS_KEY) !== null;
  } catch {
    return false; // storage is blocked
  }
}

export function noteDemoWaits(waits: boolean) {
  if (waits) sessionStorage.setItem(DEMO_WAITS_KEY, '1');
  else sessionStorage.removeItem(DEMO_WAITS_KEY);
}
